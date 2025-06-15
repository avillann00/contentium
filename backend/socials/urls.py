from django.urls import path
from .views import ConnectionView, TwitterUserView

urlpatterns = [
    path('connections/', ConnectionView.as_view(), name='connections'),
    path('twitter/user/', TwitterUserView.as_view(), name='twitter-user')
]
