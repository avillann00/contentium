from django.urls import path
from .views import RegisterView, LoginView, OAuthUserView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('oauth/', OAuthUserView.as_view(), name='oauth-user'),
]
