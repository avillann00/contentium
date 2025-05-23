from rest_framework.views import APIView, Response
from .models import Connection, Post, Insight
from .serializers import ConnectionSerializer, PostSerializer, InsightSerializer
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

class ConnectionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        connections = Connection.objects.filter(user=user)
        serializer = ConnectionSerializer(connections, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        user = request.user
        data = request.data.copy()
        data['user'] = user.id

        serializer = ConnectionSerializer(data=data)

        if serializer.is_valid():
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
            print('everything good')
            return Response(ConnectionSerializer(connection).data, status=status.HTTP_200_OK)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

