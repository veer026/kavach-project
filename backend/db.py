from mysql.connector import pooling
from config import Config

connection_pool = pooling.MySQLConnectionPool(
    pool_name="kavach_pool",
    pool_size=5,
    host=Config.DB_HOST,
    user=Config.DB_USER,
    password=Config.DB_PASSWORD,
    database=Config.DB_NAME
)

def get_db_connection():
    return connection_pool.get_connection()