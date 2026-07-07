from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
import logging

from db import get_db_connection
from utils.responses import success_response, error_response

nutrition_bp = Blueprint('nutrition', __name__)
logger = logging.getLogger(__name__)

# GET all foods (for frontend dropdown/search)
@nutrition_bp.route('/foods', methods=['GET'])
@jwt_required()
def get_foods():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM foods ORDER BY name")
        foods = cursor.fetchall()
        cursor.close()
        return success_response("Foods fetched", foods)
    except Exception as e:
        logger.error(f"Get foods error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# POST a new meal log entry
@nutrition_bp.route('/meals', methods=['POST'])
@jwt_required()
def log_meal():
    current_user_id = get_jwt_identity()
    data = request.get_json()

    if not data:
        return error_response("No data received", 400)

    food_id = data.get('food_id')
    meal_type = data.get('meal_type')
    quantity_grams = data.get('quantity_grams')
    date = data.get('date')

    if not food_id or not meal_type or not quantity_grams or not date:
        return error_response("food_id, meal_type, quantity_grams, and date are required", 400)

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO meal_logs (user_id, food_id, meal_type, quantity_grams, date) VALUES (%s, %s, %s, %s, %s)",
            (current_user_id, food_id, meal_type, quantity_grams, date)
        )
        conn.commit()
        meal_log_id = cursor.lastrowid
        cursor.close()
        return success_response("Meal logged successfully", {"meal_log_id": meal_log_id}, 201)
    except Exception as e:
        logger.error(f"Log meal error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()


# GET all meals logged for a specific date (default: today)
@nutrition_bp.route('/meals', methods=['GET'])
@jwt_required()
def get_meals():
    current_user_id = get_jwt_identity()
    date = request.args.get('date')  # e.g. /meals?date=2026-07-05

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        if date:
            cursor.execute(
                """SELECT ml.*, f.name AS food_name, f.calories_per_100g, f.protein_per_100g, 
                   f.carbs_per_100g, f.fat_per_100g
                   FROM meal_logs ml
                   JOIN foods f ON ml.food_id = f.id
                   WHERE ml.user_id = %s AND ml.date = %s
                   ORDER BY ml.logged_at""",
                (current_user_id, date)
            )
        else:
            cursor.execute(
                """SELECT ml.*, f.name AS food_name, f.calories_per_100g, f.protein_per_100g, 
                   f.carbs_per_100g, f.fat_per_100g
                   FROM meal_logs ml
                   JOIN foods f ON ml.food_id = f.id
                   WHERE ml.user_id = %s
                   ORDER BY ml.date DESC, ml.logged_at DESC""",
                (current_user_id,)
            )

        meals = cursor.fetchall()
        cursor.close()

        # Calculate actual totals based on quantity (since DB stores per-100g values)
        total_calories = 0
        total_protein = 0
        for m in meals:
            factor = float(m['quantity_grams']) / 100
            m['actual_calories'] = round(float(m['calories_per_100g']) * factor, 2)
            m['actual_protein'] = round(float(m['protein_per_100g']) * factor, 2)
            total_calories += m['actual_calories']
            total_protein += m['actual_protein']

        return success_response("Meals fetched", {
            "meals": meals,
            "totals": {
                "total_calories": round(total_calories, 2),
                "total_protein": round(total_protein, 2)
            }
        })
    except Exception as e:
        logger.error(f"Get meals error: {str(e)}")
        return error_response("Something went wrong", 500)
    finally:
        if conn:
            conn.close()