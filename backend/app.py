from flask import Flask, jsonify
import logging

from config import Config
from extensions import jwt, cors
from routes.auth_routes import auth_bp
from routes.fitness_routes import fitness_bp
from routes.nutrition_routes import nutrition_bp
from routes.quiz_routes import quiz_bp
from routes.ai_routes import ai_bp

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    jwt.init_app(app)
    cors.init_app(app)

    app.register_blueprint(auth_bp)
    app.register_blueprint(fitness_bp)
    app.register_blueprint(nutrition_bp)
    app.register_blueprint(quiz_bp)
    app.register_blueprint(ai_bp)

    logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

    @app.route('/')
    def home():
        return jsonify({"message": "Kavach backend is running!", "status": "healthy"})

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"success": False, "error": "Route not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({"success": False, "error": "Internal server error"}), 500

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, port=5000)