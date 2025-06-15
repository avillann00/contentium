from rest_framework.views import APIView, Response
from .models import Connection, Post, Insight
from .serializers import ConnectionSerializer, PostSerializer, InsightSerializer
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework import status
import requests

class ConnectionView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        user = request.user
        connections = Connection.objects.filter(user=user)
        serializer = ConnectionSerializer(connections, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request):
        if not request.user.is_authenticated:
            return Response(
                {'error': 'Authentication required'}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        user = request.user
        data = request.data.copy()
        data['user'] = user.id
        
        
        serializer = ConnectionSerializer(data=data)
        if serializer.is_valid():
            try:
                connection, created = Connection.objects.update_or_create(
                    user=user,
                    platform=data['platform'],
                    external_user_id=data['external_user_id'],
                    defaults={
                        'username': data.get('username'),
                        'profile_url': data.get('profile_url'),
                        'avatar_url': data.get('avatar_url'),
                        'access_token': data.get('access_token'),
                        'refresh_token': data.get('refresh_token'),
                        'token_expiration': data.get('token_expiration'),
                    }
                )
                return Response(ConnectionSerializer(connection).data, status=status.HTTP_200_OK)
            except Exception as e:
                return Response(
                    {'error': f'Database error: {str(e)}'}, 
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )
        else:
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class TwitterUserView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        access_token = request.data.get('access_token')
        
        if not access_token:
            return Response(
                {'error': 'Access token is required'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            response = requests.get(
                'https://api.twitter.com/2/users/me',
                headers={
                    'Authorization': f'Bearer {access_token}',
                    'Content-Type': 'application/json',
                },
                params={
                    'user.fields': 'profile_image_url,public_metrics,verified'
                }
            )
            
            if response.status_code == 200:
                return Response(response.json(), status=status.HTTP_200_OK)
            else:
                return Response(
                    {
                        'error': 'Failed to fetch Twitter user data',
                        'details': response.text
                    }, 
                    status=response.status_code
                )
                
        except requests.RequestException as e:
            return Response(
                {'error': f'Request failed: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
