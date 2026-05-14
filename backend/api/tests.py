from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Invoice, InvoiceItem, Product


class InventoryApiTests(APITestCase):
    def setUp(self):
        self.keyboard = Product.objects.create(
            name="Keyboard",
            description="Mechanical keyboard",
            price=1200,
        )
        self.mouse = Product.objects.create(
            name="Mouse",
            description="Wireless mouse",
            price=800,
        )

    def test_product_search_returns_matching_rows(self):
        response = self.client.get(reverse("product-list"), {"search": "key"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["name"], "Keyboard")

    def test_create_invoice_calculates_total_and_items(self):
        response = self.client.post(
            reverse("invoice-list"),
            {
                "customer": "Acme Corp",
                "line_items": [
                    {"product_id": self.keyboard.id, "quantity": 2},
                    {"product_id": self.mouse.id, "quantity": 1},
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invoice = Invoice.objects.get()
        self.assertEqual(invoice.amount, 3200)
        self.assertEqual(InvoiceItem.objects.filter(invoice=invoice).count(), 2)

    def test_summary_endpoint_reports_counts_and_revenue(self):
        invoice = Invoice.objects.create(customer="Alice", amount=2000)
        InvoiceItem.objects.create(invoice=invoice, product=self.keyboard, quantity=1)
        InvoiceItem.objects.create(invoice=invoice, product=self.mouse, quantity=1)

        response = self.client.get(reverse("summary"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["product_count"], 2)
        self.assertEqual(response.data["invoice_count"], 1)
        self.assertEqual(response.data["revenue"], 2000)

    def test_cannot_delete_product_used_in_invoice(self):
        invoice = Invoice.objects.create(customer="Alice", amount=1200)
        InvoiceItem.objects.create(invoice=invoice, product=self.keyboard, quantity=1)

        response = self.client.delete(reverse("product-detail", args=[self.keyboard.id]))

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Product.objects.filter(id=self.keyboard.id).exists())

# Create your tests here.
