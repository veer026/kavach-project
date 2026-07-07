from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from google import genai
import os
import logging

from db import get_db_connection
from utils.responses import success_response, error_response

ai_bp = Blueprint('ai', __name__)
logger = logging.getLogger(__name__)

# Configure Gemini with our API key
client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))


# POST - Ask the AI tutor a doubt/question
@ai_bp.route('/ai/ask', methods=['POST'])
@jwt_required()
def ask_ai():
    current_user_id = get_jwt_identity()
    data = request.get_json()
    user_message = data.get('message')

    if not user_message:
        return error_response("Message is required", 400)

    conn = None
    try:
        prompt = f"""You are a helpful tutor for a student preparing for the CDS (Combined Defence Services) exam in India. 
Answer clearly and simply, like explaining to a student. Keep it concise (under 150 words) unless more detail is needed.

Student's question: {user_message}"""

        response = client.models.generate_content(model='gemini-2.5-flash', contents=prompt)
        ai_response = response.text

        # Save the conversation to database
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO ai_chat_logs (user_id, user_message, ai_response) VALUES (%s, %s, %s)",
            (current_user_id, user_message, ai_response)
        )
        conn.commit()
        cursor.close()

        return success_response("AI response generated", {"response": ai_response})
    except Exception as e:
        logger.error(f"AI ask error: {str(e)}")
        return error_response("Something went wrong with the AI service", 500)
    finally:
        if conn:
            conn.close()


# POST - Generate a personalized study plan based on weak topics
@ai_bp.route('/ai/study-plan', methods=['POST'])
@jwt_required()
def generate_study_plan():
    current_user_id = get_jwt_identity()
    data = request.get_json()
    exam_date = data.get('target_exam_date')

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Get user's weak topics from analytics (reusing our quiz analytics logic)
        cursor.execute(
            """SELECT t.name AS topic, s.name AS subject,
                      ROUND(SUM(qa.is_correct) / COUNT(*) * 100, 1) AS accuracy_percent
               FROM quiz_attempts qa
               JOIN questions q ON qa.question_id = q.id
               JOIN topics t ON q.topic_id = t.id
               JOIN subjects s ON t.subject_id = s.id
               WHERE qa.user_id = %s
               GROUP BY t.id
               ORDER BY accuracy_percent ASC
               LIMIT 5""",
            (current_user_id,)
        )
        weak_topics = cursor.fetchall()

        if not weak_topics:
            weak_topics_text = "No quiz attempts yet, so focus on covering all subjects broadly: English, General Knowledge, and Maths."
        else:
            weak_topics_text = "\n".join([f"- {t['subject']} - {t['topic']}: {t['accuracy_percent']}% accuracy" for t in weak_topics])

        prompt = f"""You are creating a study plan for a student preparing for the CDS (Combined Defence Services) exam.

Here is the student's current performance by topic (lowest accuracy first):
{weak_topics_text}

Target exam date: {exam_date if exam_date else "not specified, assume 3 months from now"}

Create a focused, practical weekly study plan that prioritizes their weakest topics first. Keep it structured with clear headings per week. Keep the total response under 300 words."""

        response = client.models.generate_content(model='gemini-2.5-flash', contents=prompt)
        ai_plan_text = response.text

        # Save the plan to database
        cursor2 = conn.cursor()
        cursor2.execute(
            "INSERT INTO study_plans (user_id, target_exam_date, ai_summary, start_date, status) VALUES (%s, %s, %s, CURDATE(), 'active')",
            (current_user_id, exam_date, ai_plan_text)
        )
        conn.commit()
        plan_id = cursor2.lastrowid
        cursor.close()
        cursor2.close()

        return success_response("Study plan generated", {
            "plan_id": plan_id,
            "study_plan": ai_plan_text,
            "based_on_weak_topics": weak_topics
        }, 201)
    except Exception as e:
        logger.error(f"Study plan generation error: {str(e)}")
        return error_response("Something went wrong generating your study plan", 500)
    finally:
        if conn:
            conn.close()


# GET - View past AI chat history
@ai_bp.route('/ai/history', methods=['GET'])
@jwt_required()
def get_ai_history():
    current_user_id = get_jwt_identity()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT * FROM ai_chat_logs WHERE user_id = %s ORDER BY created_at DESC LIMIT 20",
            (current_user_id,)
        )
        history = cursor.fetchall()
        cursor.close()
        return success_response("Chat history fetched", history)
    except Exception as e:
        logger.error(f"Get AI history error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()