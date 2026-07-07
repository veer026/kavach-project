from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
import logging

from db import get_db_connection
from utils.responses import success_response, error_response

quiz_bp = Blueprint('quiz', __name__)
logger = logging.getLogger(__name__)

# GET all subjects
@quiz_bp.route('/subjects', methods=['GET'])
@jwt_required()
def get_subjects():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM subjects ORDER BY name")
        subjects = cursor.fetchall()
        cursor.close()
        return success_response("Subjects fetched", subjects)
    except Exception as e:
        logger.error(f"Get subjects error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET all topics for a subject
@quiz_bp.route('/subjects/<int:subject_id>/topics', methods=['GET'])
@jwt_required()
def get_topics(subject_id):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM topics WHERE subject_id = %s ORDER BY name", (subject_id,))
        topics = cursor.fetchall()
        cursor.close()
        return success_response("Topics fetched", topics)
    except Exception as e:
        logger.error(f"Get topics error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET questions for a topic (WITHOUT revealing correct answer)
@quiz_bp.route('/topics/<int:topic_id>/questions', methods=['GET'])
@jwt_required()
def get_questions(topic_id):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """SELECT id, question_text, option_a, option_b, option_c, option_d, difficulty 
               FROM questions WHERE topic_id = %s""",
            (topic_id,)
        )
        questions = cursor.fetchall()
        cursor.close()
        return success_response("Questions fetched", questions)
    except Exception as e:
        logger.error(f"Get questions error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# POST submit an answer to a question
@quiz_bp.route('/quiz/attempt', methods=['POST'])
@jwt_required()
def submit_attempt():
    current_user_id = get_jwt_identity()
    data = request.get_json()

    question_id = data.get('question_id')
    selected_option = data.get('selected_option')

    if not question_id or not selected_option:
        return error_response("question_id and selected_option are required", 400)

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Get the correct answer + explanation (server checks, never trust frontend)
        cursor.execute("SELECT correct_option, explanation FROM questions WHERE id = %s", (question_id,))
        question = cursor.fetchone()

        if not question:
            cursor.close()
            return error_response("Question not found", 404)

        is_correct = (selected_option.upper() == question['correct_option'].upper())

        cursor2 = conn.cursor()
        cursor2.execute(
            "INSERT INTO quiz_attempts (user_id, question_id, selected_option, is_correct) VALUES (%s, %s, %s, %s)",
            (current_user_id, question_id, selected_option, is_correct)
        )
        conn.commit()
        cursor.close()
        cursor2.close()

        return success_response("Attempt recorded", {
            "is_correct": is_correct,
            "correct_option": question['correct_option'],
            "explanation": question['explanation']
        })
    except Exception as e:
        logger.error(f"Submit attempt error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET performance analytics — weak topics
@quiz_bp.route('/quiz/analytics', methods=['GET'])
@jwt_required()
def get_analytics():
    current_user_id = get_jwt_identity()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """SELECT t.name AS topic, s.name AS subject,
                      COUNT(*) AS total_attempts,
                      SUM(qa.is_correct) AS correct_attempts,
                      ROUND(SUM(qa.is_correct) / COUNT(*) * 100, 1) AS accuracy_percent
               FROM quiz_attempts qa
               JOIN questions q ON qa.question_id = q.id
               JOIN topics t ON q.topic_id = t.id
               JOIN subjects s ON t.subject_id = s.id
               WHERE qa.user_id = %s
               GROUP BY t.id
               ORDER BY accuracy_percent ASC""",
            (current_user_id,)
        )
        analytics = cursor.fetchall()
        cursor.close()
        return success_response("Analytics fetched", analytics)
    except Exception as e:
        logger.error(f"Get analytics error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()