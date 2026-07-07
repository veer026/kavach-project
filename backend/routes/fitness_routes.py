from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
import logging

from db import get_db_connection
from utils.responses import success_response, error_response

fitness_bp = Blueprint('fitness', __name__)
logger = logging.getLogger(__name__)

# GET all exercises (so frontend can show a dropdown list)
@fitness_bp.route('/exercises', methods=['GET'])
@jwt_required()
def get_exercises():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM exercises ORDER BY category, name")
        exercises = cursor.fetchall()
        cursor.close()
        return success_response("Exercises fetched", exercises)
    except Exception as e:
        logger.error(f"Get exercises error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# POST a new workout session (with multiple sets inside it)
@fitness_bp.route('/workouts', methods=['POST'])
@jwt_required()
def create_workout():
    current_user_id = get_jwt_identity()
    data = request.get_json()

    if not data:
        return error_response("No data received", 400)

    date = data.get('date')
    session_type = data.get('session_type')
    notes = data.get('notes', '')
    sets = data.get('sets', [])  # list of {exercise_id, reps, weight_kg, duration_seconds, distance_km}

    if not date or not sets:
        return error_response("Date and at least one set are required", 400)

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Create the workout session first
        cursor.execute(
            "INSERT INTO workout_sessions (user_id, date, session_type, notes) VALUES (%s, %s, %s, %s)",
            (current_user_id, date, session_type, notes)
        )
        session_id = cursor.lastrowid

        # Then insert each set, linked to this session
        for i, s in enumerate(sets):
            cursor.execute(
                """INSERT INTO workout_sets 
                (session_id, exercise_id, set_number, reps, weight_kg, duration_seconds, distance_km) 
                VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (session_id, s.get('exercise_id'), i + 1, s.get('reps'),
                 s.get('weight_kg'), s.get('duration_seconds'), s.get('distance_km'))
            )

        conn.commit()
        cursor.close()
        return success_response("Workout logged successfully", {"session_id": session_id}, 201)
    except Exception as e:
        logger.error(f"Create workout error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET all workouts for the logged-in user
@fitness_bp.route('/workouts', methods=['GET'])
@jwt_required()
def get_workouts():
    current_user_id = get_jwt_identity()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT * FROM workout_sessions WHERE user_id = %s ORDER BY date DESC",
            (current_user_id,)
        )
        sessions = cursor.fetchall()
        cursor.close()
        return success_response("Workouts fetched", sessions)
    except Exception as e:
        logger.error(f"Get workouts error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET one specific workout with all its sets (detail view)
@fitness_bp.route('/workouts/<int:session_id>', methods=['GET'])
@jwt_required()
def get_workout_detail(session_id):
    current_user_id = get_jwt_identity()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT * FROM workout_sessions WHERE id = %s AND user_id = %s",
            (session_id, current_user_id)
        )
        session = cursor.fetchone()
        if not session:
            cursor.close()
            return error_response("Workout not found", 404)

        cursor.execute(
            """SELECT ws.*, e.name AS exercise_name, e.category 
               FROM workout_sets ws 
               JOIN exercises e ON ws.exercise_id = e.id 
               WHERE ws.session_id = %s 
               ORDER BY ws.set_number""",
            (session_id,)
        )
        sets = cursor.fetchall()
        cursor.close()

        session['sets'] = sets
        return success_response("Workout detail fetched", session)
    except Exception as e:
        logger.error(f"Get workout detail error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()