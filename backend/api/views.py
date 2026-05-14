from rest_framework import filters, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Invoice, InvoiceItem, Product
from .serializers import InvoiceSerializer, ProductSerializer


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "price", "id"]

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if InvoiceItem.objects.filter(product=product).exists():
            return Response(
                {
                    "detail": "This product is already used in an invoice and cannot be deleted."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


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
                "invoice_count": invoices.count(),
                "revenue": sum(invoice.amount for invoice in invoices),
            }
        )
