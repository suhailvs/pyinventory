from django.contrib import admin

from .models import Invoice, InvoiceItem, Product, PurchaseEntry, PurchaseEntryItem, User


class InvoiceItemInline(admin.TabularInline):
    model = InvoiceItem
    extra = 0


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "description")
    search_fields = ("name", "description")


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "date", "amount")
    search_fields = ("customer",)
    inlines = [InvoiceItemInline]


class PurchaseEntryItemInline(admin.TabularInline):
    model = PurchaseEntryItem
    extra = 0


@admin.register(PurchaseEntry)
class PurchaseEntryAdmin(admin.ModelAdmin):
    list_display = ("id", "supplier", "date", "amount")
    search_fields = ("supplier",)
    inlines = [PurchaseEntryItemInline]


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("id", "username", "email", "phone", "is_staff")
    search_fields = ("username", "email", "phone")

# Register your models here.
