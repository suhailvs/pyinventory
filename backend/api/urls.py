from rest_framework.authtoken import views
from django.urls import include, path
urlpatterns = [
    path('api-token-auth/', views.obtain_auth_token)
]