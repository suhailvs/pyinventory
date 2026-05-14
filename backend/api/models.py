from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    phone = models.CharField(max_length=50, blank=False)

class Invoice(models.Model):
    customer = models.CharField(max_length=50)
    date = models.DateTimeField(auto_now_add=True)
    amount = models.IntegerField()

class Product(models.Model):
    name = models.CharField(max_length=50)
    description = models.CharField(max_length=150)
    price = models.IntegerField()

class InvoiceItem(models.Model):
    invoice = models.ForeignKey("Invoice", on_delete=models.CASCADE, related_name="listings")
    product = models.ForeignKey("Product", on_delete=models.CASCADE, related_name="listings")
    quantity = models.IntegerField()