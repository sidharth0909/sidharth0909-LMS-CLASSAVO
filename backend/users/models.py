# backend/users/models.py

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.core.exceptions import ValidationError


def validate_edu_email(value):
    """
    Custom validator — enforces .edu email addresses only.
    Called automatically by Django before saving to DB.
    """
    if not value.endswith('.edu'):
        raise ValidationError(
            'Only .edu email addresses are allowed. '
            f'"{value}" is not a valid educational email.'
        )


class UserManager(BaseUserManager):
    """
    Custom manager because we use email as the unique identifier
    instead of Django's default username.
    """

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        
        email = self.normalize_email(email)  # lowercase the domain part
        validate_edu_email(email)            # enforce .edu

        user = self.model(email=email, **extra_fields)
        user.set_password(password)          # hashes the password
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        """Used by: python manage.py createsuperuser"""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', User.Role.INSTRUCTOR)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """
    Custom User model.

    AbstractBaseUser  → Gives us password hashing, last_login etc.
                        but NO fields — we define everything.
    PermissionsMixin  → Adds is_superuser, groups, permissions.
    """

    class Role(models.TextChoices):
        """
        TextChoices creates an enum-like structure.
        Stored as short strings in DB ('instructor', 'student')
        but accessed as User.Role.INSTRUCTOR in code.
        """
        INSTRUCTOR = 'instructor', 'Instructor'
        STUDENT = 'student', 'Student'

    # ── Core fields ────────────────────────────────────────
    email = models.EmailField(
        unique=True,
        validators=[validate_edu_email],
        help_text='Must be a .edu email address'
    )
    full_name = models.CharField(max_length=150)
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT        # Default to student if not specified
    )

    # ── Django required fields ──────────────────────────────
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)  # Can access /admin
    date_joined = models.DateTimeField(auto_now_add=True)

    # ── Tell Django to use our custom manager ───────────────
    objects = UserManager()

    # ── Replace username with email ─────────────────────────
    USERNAME_FIELD = 'email'       # Used for login
    REQUIRED_FIELDS = ['full_name', 'role']  # Asked by createsuperuser

    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'

    def __str__(self):
        return f'{self.email} ({self.role})'

    @property
    def is_instructor(self):
        return self.role == self.Role.INSTRUCTOR

    @property
    def is_student(self):
        return self.role == self.Role.STUDENT