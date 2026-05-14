from django.contrib.auth.models import AbstractUser
from django.db import models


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
    price = models.IntegerField()

    class Meta:
        ordering = ["name", "id"]

    def __str__(self):
        return self.name

class InvoiceItem(models.Model):
    invoice = models.ForeignKey("Invoice", on_delete=models.CASCADE, related_name="listings")
    product = models.ForeignKey("Product", on_delete=models.CASCADE, related_name="listings")
    quantity = models.IntegerField()

    def __str__(self):
        return f"{self.product} x {self.quantity}"
