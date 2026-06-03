# backend/users/views.py

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate, get_user_model

from .serializers import RegisterSerializer, LoginSerializer, UserProfileSerializer

User = get_user_model()


def get_tokens_for_user(user):
    """
    Generate JWT token pair for a given user.
    RefreshToken.for_user() creates tokens and embeds user id in payload.
    """
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


@api_view(['POST'])
@permission_classes([AllowAny])   # No auth needed to register
def register_view(request):
    """
    POST /api/auth/register/
    Body: { email, full_name, role, password, confirm_password }
    """
    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():
        user = serializer.save()
        tokens = get_tokens_for_user(user)
        user_data = UserProfileSerializer(user).data

        return Response({
            'message': 'Account created successfully.',
            'user': user_data,
            'tokens': tokens
        }, status=status.HTTP_201_CREATED)

    return Response({
        'errors': serializer.errors
    }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])   # No auth needed to login
def login_view(request):
    """
    POST /api/auth/login/
    Body: { email, password }
    Returns JWT tokens + user profile
    """
    serializer = LoginSerializer(data=request.data)

    if serializer.is_valid():
        email = serializer.validated_data['email'].lower()
        password = serializer.validated_data['password']

        # authenticate() checks email+password against DB
        # Returns user object if valid, None if not
        user = authenticate(request, username=email, password=password)

        if user is None:
            return Response({
                'error': 'Invalid email or password.'
            }, status=status.HTTP_401_UNAUTHORIZED)

        if not user.is_active:
            return Response({
                'error': 'This account has been deactivated.'
            }, status=status.HTTP_403_FORBIDDEN)

        tokens = get_tokens_for_user(user)
        user_data = UserProfileSerializer(user).data

        return Response({
            'message': 'Login successful.',
            'user': user_data,
            'tokens': tokens
        }, status=status.HTTP_200_OK)

    return Response({
        'errors': serializer.errors
    }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    """
    GET /api/auth/me/
    Returns current logged-in user's profile.
    request.user is automatically populated by JWT middleware.
    """
    serializer = UserProfileSerializer(request.user)
    return Response(serializer.data)