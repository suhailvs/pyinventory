from django.db import transaction
from rest_framework import serializers

from .models import Invoice, InvoiceItem, Product


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ["id", "name", "description", "price"]


class InvoiceItemReadSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    description = serializers.CharField(source="product.description", read_only=True)
    unit_price = serializers.IntegerField(source="product.price", read_only=True)
    total = serializers.SerializerMethodField()

    class Meta:
        model = InvoiceItem
        fields = [
            "id",
            "product_id",
            "product_name",
            "description",
            "unit_price",
            "quantity",
            "total",
        ]

    def get_total(self, obj):
        return obj.product.price * obj.quantity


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
        return value

    @transaction.atomic
    def create(self, validated_data):
        line_items = validated_data.pop("line_items")
        invoice = Invoice.objects.create(amount=0, **validated_data)
        total = 0

        for item in line_items:
            product = item["product"]
            quantity = item["quantity"]
            InvoiceItem.objects.create(
                invoice=invoice,
                product=product,
                quantity=quantity,
            )
            total += product.price * quantity

        invoice.amount = total
        invoice.save(update_fields=["amount"])
        return invoice
