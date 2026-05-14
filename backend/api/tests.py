from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Invoice, InvoiceItem, Product, PurchaseEntry, PurchaseEntryItem


class InventoryApiTests(APITestCase):
    def setUp(self):
        self.keyboard = Product.objects.create(
            name="Keyboard",
            description="Mechanical keyboard",
        )
        self.mouse = Product.objects.create(
            name="Mouse",
            description="Wireless mouse",
        )
        self.purchase_entry = PurchaseEntry.objects.create(
            supplier="Acme Supplies",
            date="2026-05-10",
            amount=16000,
        )
        PurchaseEntryItem.objects.create(
            purchase_entry=self.purchase_entry,
            product=self.keyboard,
            expiry="2027-05-01",
            hns_code="8471",
            price=1200,
            stock=10,
        )
        PurchaseEntryItem.objects.create(
            purchase_entry=self.purchase_entry,
            product=self.mouse,
            expiry="2027-06-01",
            hns_code="8471",
            price=800,
            stock=5,
        )

    def test_product_search_returns_matching_rows(self):
        response = self.client.get(reverse("product-list"), {"search": "key"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["name"], "Keyboard")
        self.assertEqual(response.data[0]["price"], 1200)
        self.assertEqual(response.data[0]["stock"], 10)

    def test_create_purchase_entry_calculates_total(self):
        response = self.client.post(
            reverse("purchase-entry-list"),
            {
                "supplier": "Fresh Stock",
                "date": "2026-05-14",
                "line_items": [
                    {
                        "product_id": self.keyboard.id,
                        "expiry": "2027-07-01",
                        "hns_code": "A1",
                        "price": 1400,
                        "stock": 4,
                    },
                    {
                        "product_id": self.mouse.id,
                        "expiry": "2027-08-01",
                        "hns_code": "B2",
                        "price": 900,
                        "stock": 3,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        purchase_entry = PurchaseEntry.objects.get(id=response.data["id"])
        self.assertEqual(purchase_entry.amount, 8300)
        self.assertEqual(purchase_entry.items.count(), 2)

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
        keyboard_item = InvoiceItem.objects.get(invoice=invoice, product=self.keyboard)
        self.assertEqual(keyboard_item.unit_price, 1200)
        self.assertEqual(self.keyboard.current_stock, 8)
        self.assertEqual(self.mouse.current_stock, 4)

    def test_create_invoice_rejects_when_stock_is_insufficient(self):
        response = self.client.post(
            reverse("invoice-list"),
            {
                "customer": "Acme Corp",
                "line_items": [
                    {"product_id": self.mouse.id, "quantity": 6},
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.mouse.current_stock, 5)

    def test_summary_endpoint_reports_counts_and_revenue(self):
        invoice = Invoice.objects.create(customer="Alice", amount=2000)
        InvoiceItem.objects.create(invoice=invoice, product=self.keyboard, unit_price=1200, quantity=1)
        InvoiceItem.objects.create(invoice=invoice, product=self.mouse, unit_price=800, quantity=1)

        response = self.client.get(reverse("summary"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["product_count"], 2)
        self.assertEqual(response.data["purchase_entry_count"], 1)
        self.assertEqual(response.data["invoice_count"], 1)
        self.assertEqual(response.data["revenue"], 2000)

    def test_cannot_delete_product_used_in_invoice(self):
        invoice = Invoice.objects.create(customer="Alice", amount=1200)
        InvoiceItem.objects.create(invoice=invoice, product=self.keyboard, unit_price=1200, quantity=1)

        response = self.client.delete(reverse("product-detail", args=[self.keyboard.id]))

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Product.objects.filter(id=self.keyboard.id).exists())
