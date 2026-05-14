from rest_framework import filters, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Invoice, InvoiceItem, Product, PurchaseEntry, PurchaseEntryItem
from .serializers import InvoiceSerializer, ProductSerializer, PurchaseEntrySerializer


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "id"]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        limit = request.query_params.get("limit")
        if limit:
            try:
                queryset = queryset[: max(1, int(limit))]
            except ValueError:
                pass
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if PurchaseEntryItem.objects.filter(product=product).exists():
            return Response(
                {
                    "detail": "This product is already used in a purchase entry and cannot be deleted."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if InvoiceItem.objects.filter(product=product).exists():
            return Response(
                {
                    "detail": "This product is already used in an invoice and cannot be deleted."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class PurchaseEntryViewSet(viewsets.ModelViewSet):
    serializer_class = PurchaseEntrySerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["supplier", "items__product__name", "items__hns_code"]
    ordering_fields = ["date", "amount", "id"]

    def get_queryset(self):
        return PurchaseEntry.objects.prefetch_related("items__product").all()


class InvoiceViewSet(viewsets.ModelViewSet):
    serializer_class = InvoiceSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["customer"]
    ordering_fields = ["date", "amount", "id"]

    def get_queryset(self):
        return Invoice.objects.prefetch_related("listings__product").all()


class SummaryView(APIView):
    def get(self, request):
        invoices = Invoice.objects.prefetch_related("listings")
        return Response(
            {
                "product_count": Product.objects.count(),
                "purchase_entry_count": PurchaseEntry.objects.count(),
                "invoice_count": invoices.count(),
                "revenue": sum(invoice.amount for invoice in invoices),
            }
        )
