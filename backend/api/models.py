from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Sum
from django.utils import timezone


class User(AbstractUser):
    phone = models.CharField(max_length=50, blank=False)

    def __str__(self):
        return self.username

class Invoice(models.Model):
    customer = models.CharField(max_length=50, blank=True)
    date = models.DateTimeField(auto_now_add=True)
    amount = models.IntegerField()

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"Invoice #{self.id} - {self.customer}"

class Product(models.Model):
    name = models.CharField(max_length=50)
    description = models.CharField(max_length=150)

    class Meta:
        ordering = ["name", "id"]

    def __str__(self):
        return self.name

    @property
    def current_stock(self):
        return self.purchase_items.aggregate(total=Sum("stock"))["total"] or 0

    @property
    def current_price(self):
        latest_item = self.purchase_items.order_by("-purchase_entry__date", "-id").first()
        return latest_item.price if latest_item else 0


class PurchaseEntry(models.Model):
    supplier = models.CharField(max_length=100)
    date = models.DateField(default=timezone.localdate)
    amount = models.IntegerField(default=0)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"Purchase #{self.id} - {self.supplier}"


class PurchaseEntryItem(models.Model):
    purchase_entry = models.ForeignKey("PurchaseEntry", on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("Product", on_delete=models.CASCADE, related_name="purchase_items")
    expiry = models.DateField(blank=True, null=True)
    hns_code = models.CharField(max_length=50, blank=True)
    price = models.IntegerField()
    stock = models.PositiveIntegerField()

    class Meta:
        ordering = ["expiry", "id"]

    def __str__(self):
        return f"{self.product} x {self.stock}"

class InvoiceItem(models.Model):
    invoice = models.ForeignKey("Invoice", on_delete=models.CASCADE, related_name="listings")
    product = models.ForeignKey("Product", on_delete=models.CASCADE, related_name="listings")
    unit_price = models.IntegerField(default=0)
    quantity = models.IntegerField()

    def __str__(self):
        return f"{self.product} x {self.quantity}"
