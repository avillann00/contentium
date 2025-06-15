from .serializers import RegisterSerializer, LoginSerializer
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from .models import CustomUser

class RegisterView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({'message': 'User successfully registered.'}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid(): 
            user = serializer.validated_data['user']
            refresh = RefreshToken.for_user(user)
            return Response({
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'is_pro': user.is_pro
                },
                'access': str(refresh.access_token),
                'refresh': str(refresh)
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class OAuthUserView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        provider = request.data.get('provider')  
        provider_id = request.data.get('provider_id')  
        email = request.data.get('email')
        name = request.data.get('name', '')
        username = request.data.get('username', '')
        
        if not provider or not provider_id:
            return Response(
                {'error': 'Provider and provider_id are required'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        oauth_username = f"{provider}_{provider_id}"
        
        try:
            user = CustomUser.objects.get(username=oauth_username)
        except CustomUser.DoesNotExist:
            name_parts = name.split(' ', 1) if name else ['', '']
            first_name = name_parts[0]
            last_name = name_parts[1] if len(name_parts) > 1 else ''
            
            if not email:
                email = f"{oauth_username}@{provider}.oauth"
            
            user = CustomUser.objects.create_user(
                email=email,
                username=oauth_username,
                first_name=first_name,
                last_name=last_name,
                password=None  
            )
            user.set_unusable_password()  
            user.save()
        
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'is_pro': user.is_pro
            },
            'access': str(refresh.access_token),
            'refresh': str(refresh)
        }, status=status.HTTP_200_OK)
