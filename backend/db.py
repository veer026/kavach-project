from mysql.connector import pooling
from config import Config
import os

ca_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), Config.DB_SSL_CA)

connection_pool = pooling.MySQLConnectionPool(
    pool_name="kavach_pool",
    pool_size=5,
    host=Config.DB_HOST,
    port=Config.DB_PORT,
    user=Config.DB_USER,
    password=Config.DB_PASSWORD,
    database=Config.DB_NAME,
    ssl_ca=ca_path,
    ssl_verify_cert=True
)

def get_db_connection():
    return connection_pool.get_connection()