from flask import Blueprint, request
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
import mysql.connector
import logging

from db import get_db_connection
from utils.responses import success_response, error_response
from utils.validators import is_valid_email, is_valid_password

auth_bp = Blueprint('auth', __name__)
logger = logging.getLogger(__name__)

@auth_bp.route('/signup', methods=['POST'])
def signup():
    data = request.get_json()
    if not data:
        return error_response("No data received", 400)

    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return error_response("Name, email, and password are required", 400)
    if not is_valid_email(email):
        return error_response("Invalid email format", 400)

    valid_pw, pw_message = is_valid_password(password)
    if not valid_pw:
        return error_response(pw_message, 400)

    hashed_password = generate_password_hash(password)
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO users (name, email, password_hash) VALUES (%s, %s, %s)",
            (name, email, hashed_password)
        )
        conn.commit()
        new_user_id = cursor.lastrowid
        cursor.close()
        logger.info(f"New user created: {email}")
        return success_response("Account created successfully", {"user_id": new_user_id}, 201)
    except mysql.connector.IntegrityError:
        return error_response("An account with this email already exists", 409)
    except Exception as e:
        logger.error(f"Signup error: {str(e)}")
        return error_response("Something went wrong, please try again", 500)
    finally:
        if conn:
            conn.close()


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return error_response("No data received", 400)

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return error_response("Email and password are required", 400)

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
        cursor.close()

        if not user or not check_password_hash(user['password_hash'], password):
            return error_response("Invalid email or password", 401)

        access_token = create_access_token(identity=str(user['id']))

        cursor2 = conn.cursor()
        cursor2.execute("UPDATE users SET last_login = NOW() WHERE id = %s", (user['id'],))
        conn.commit()
        cursor2.close()

        return success_response("Login successful", {
            "access_token": access_token,
            "user": {"id": user['id'], "name": user['name'], "email": user['email'], "role": user['role']}
        })
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return error_response("Something went wrong, please try again", 500)
    finally:
        if conn:
            conn.close()


@auth_bp.route('/profile', methods=['GET'])
@jwt_required()
def profile():
    current_user_id = get_jwt_identity()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, name, email, phone, date_of_birth, gender, height_cm, current_weight_kg, target_weight_kg, role, created_at FROM users WHERE id = %s",
            (current_user_id,)
        )
        user = cursor.fetchone()
        cursor.close()
        if not user:
            return error_response("User not found", 404)
        return success_response("Profile fetched", user)
    except Exception as e:
        logger.error(f"Profile fetch error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


@auth_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    current_user_id = get_jwt_identity()
    data = request.get_json()

    allowed_fields = ['name', 'phone', 'date_of_birth', 'gender', 'height_cm', 'current_weight_kg', 'target_weight_kg']
    updates = {k: v for k, v in data.items() if k in allowed_fields}

    if not updates:
        return error_response("No valid fields to update", 400)

    set_clause = ", ".join([f"{key} = %s" for key in updates.keys()])
    values = list(updates.values()) + [current_user_id]

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(f"UPDATE users SET {set_clause} WHERE id = %s", values)
        conn.commit()
        cursor.close()
        return success_response("Profile updated successfully")
    except Exception as e:
        logger.error(f"Profile update error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()