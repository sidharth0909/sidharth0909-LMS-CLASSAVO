# backend/users/serializers.py

from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import validate_edu_email

User = get_user_model()
# get_user_model() is always preferred over importing User directly
# It respects AUTH_USER_MODEL setting — future-proof


class RegisterSerializer(serializers.ModelSerializer):
    """
    Handles new user registration.
    ModelSerializer auto-generates fields from the model.
    """
    password = serializers.CharField(
        write_only=True,        # Never returned in response
        min_length=8,
        style={'input_type': 'password'}
    )
    confirm_password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'}
    )

    class Meta:
        model = User
        fields = ['email', 'full_name', 'role', 'password', 'confirm_password']

    def validate_email(self, value):
        """
        Field-level validation — called automatically by DRF
        Method name pattern: validate_<fieldname>
        """
        value = value.lower()
        try:
            validate_edu_email(value)
        except DjangoValidationError as e:
            raise serializers.ValidationError(str(e.message))
        return value

    def validate(self, attrs):
        """
        Object-level validation — runs after field validation.
        Used when validation needs multiple fields together.
        """
        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({
                'confirm_password': 'Passwords do not match.'
            })
        return attrs

    def create(self, validated_data):
        validated_data.pop('confirm_password')  # Remove before creating user
        user = User.objects.create_user(**validated_data)
        return user


class LoginSerializer(serializers.Serializer):
    """
    Handles login — just validates email/password format.
    Actual authentication is done in the view.
    """
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Returns safe user data — no password fields.
    Used in /me endpoint and embedded in JWT response.
    """
    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'role', 'date_joined']
        read_only_fields = fields  # This serializer is read-only
