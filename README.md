# 📚 LMS — Learning Management System

A full-stack Learning Management System built with:
- **Backend**: Django REST Framework (Python)
- **Frontend**: Next.js (React)
- **Editor**: Plate.js (rich text for chapter content)
- **Auth**: JWT (JSON Web Tokens) with .edu email restriction

## 👥 Roles
- **Instructor**: Create courses, chapters, manage visibility
- **Student**: Browse courses, enroll, read public chapters

## 🚀 Getting Started

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## 📁 Project Structure
```
lms-project/
├── backend/      # Django REST Framework API
├── frontend/     # Next.js application
└── README.md
```