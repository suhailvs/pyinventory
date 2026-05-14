from django.db import transaction
from django.db.models import F
from rest_framework import serializers

from .models import Invoice, InvoiceItem, Product, PurchaseEntry, PurchaseEntryItem


class ProductSerializer(serializers.ModelSerializer):
    price = serializers.IntegerField(source="current_price", read_only=True)
    stock = serializers.IntegerField(source="current_stock", read_only=True)

    class Meta:
        model = Product
        fields = ["id", "name", "description", "price", "stock"]


class PurchaseEntryItemReadSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    description = serializers.CharField(source="product.description", read_only=True)
    total = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseEntryItem
        fields = [
            "id",
            "product_id",
            "product_name",
            "description",
            "expiry",
            "hns_code",
            "price",
            "stock",
            "total",
        ]

    def get_total(self, obj):
        return obj.price * obj.stock


class PurchaseEntryItemWriteSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(),
        source="product",
    )
    expiry = serializers.DateField(required=False, allow_null=True)
    hns_code = serializers.CharField(required=False, allow_blank=True, max_length=50)
    price = serializers.IntegerField(min_value=0)
    stock = serializers.IntegerField(min_value=1)


class PurchaseEntrySerializer(serializers.ModelSerializer):
    items = PurchaseEntryItemReadSerializer(many=True, read_only=True)
    line_items = PurchaseEntryItemWriteSerializer(many=True, write_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseEntry
        fields = [
            "id",
            "supplier",
            "date",
            "amount",
            "item_count",
            "items",
            "line_items",
        ]
        read_only_fields = ["id", "amount", "item_count", "items"]

    def get_item_count(self, obj):
        return obj.items.count()

    def validate_line_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one purchase item is required.")
        return value

    @transaction.atomic
    def create(self, validated_data):
        line_items = validated_data.pop("line_items")
        purchase_entry = PurchaseEntry.objects.create(amount=0, **validated_data)
        amount = 0

        for item in line_items:
            purchase_item = PurchaseEntryItem.objects.create(
                purchase_entry=purchase_entry,
                product=item["product"],
                expiry=item.get("expiry"),
                hns_code=item.get("hns_code", ""),
                price=item["price"],
                stock=item["stock"],
            )
            amount += purchase_item.price * purchase_item.stock

        purchase_entry.amount = amount
        purchase_entry.save(update_fields=["amount"])
        return purchase_entry


class InvoiceItemReadSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    description = serializers.CharField(source="product.description", read_only=True)
    stock_remaining = serializers.SerializerMethodField()
    total = serializers.SerializerMethodField()

    class Meta:
        model = InvoiceItem
        fields = [
            "id",
            "product_id",
            "product_name",
            "description",
            "unit_price",
            "stock_remaining",
            "quantity",
            "total",
        ]

    def get_stock_remaining(self, obj):
        return obj.product.current_stock

    def get_total(self, obj):
        return obj.unit_price * obj.quantity


class InvoiceItemWriteSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(),
        source="product",
    )
    quantity = serializers.IntegerField(min_value=1)


class InvoiceSerializer(serializers.ModelSerializer):
    items = InvoiceItemReadSerializer(source="listings", many=True, read_only=True)
    line_items = InvoiceItemWriteSerializer(many=True, write_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = [
            "id",
            "customer",
            "date",
            "amount",
            "item_count",
            "items",
            "line_items",
        ]
        read_only_fields = ["id", "date", "amount", "item_count", "items"]

    def get_item_count(self, obj):
        return sum(item.quantity for item in obj.listings.all())

    def validate_line_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one line item is required.")
        requested = {}
        for item in value:
            product = item["product"]
            quantity = item["quantity"]
            requested[product.pk] = requested.get(product.pk, 0) + quantity
            if product.current_stock < requested[product.pk]:
                raise serializers.ValidationError(
                    f"Insufficient stock for {product.name}. Available: {product.current_stock}."
                )
        return value

    @transaction.atomic
    def create(self, validated_data):
        line_items = validated_data.pop("line_items")
        invoice = Invoice.objects.create(amount=0, **validated_data)
        total = 0

        for item in line_items:
            product = Product.objects.get(pk=item["product"].pk)
            quantity = item["quantity"]
            batches = list(
                PurchaseEntryItem.objects.select_for_update()
                .filter(product=product, stock__gt=0)
                .order_by(F("expiry").asc(nulls_last=True), "purchase_entry__date", "id")
            )

            available = sum(batch.stock for batch in batches)
            if available < quantity:
                raise serializers.ValidationError(
                    {"line_items": [f"Insufficient stock for {product.name}. Available: {available}."]}
                )

            remaining = quantity
            for batch in batches:
                if remaining == 0:
                    break
                used = min(batch.stock, remaining)
                PurchaseEntryItem.objects.filter(pk=batch.pk).update(stock=F("stock") - used)
                remaining -= used

            unit_price = product.current_price
            InvoiceItem.objects.create(
                invoice=invoice,
                product=product,
                unit_price=unit_price,
                quantity=quantity,
            )
            total += unit_price * quantity

        invoice.amount = total
        invoice.save(update_fields=["amount"])
        return invoice
