from django.urls import include, path
from rest_framework import routers
from rest_framework.authtoken import views

from .views import InvoiceViewSet, ProductViewSet, PurchaseEntryViewSet, SummaryView

router = routers.DefaultRouter()
router.register("products", ProductViewSet, basename="product")
router.register("purchase-entries", PurchaseEntryViewSet, basename="purchase-entry")
router.register("invoices", InvoiceViewSet, basename="invoice")

urlpatterns = [
    path("api-token-auth/", views.obtain_auth_token),
    path("summary/", SummaryView.as_view(), name="summary"),
    path("", include(router.urls)),
]
