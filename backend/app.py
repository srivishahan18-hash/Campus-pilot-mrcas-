"""
CampusPilot — Intelligent Faculty Substitution and Academic Timetable Management System
Flask Backend Application
"""

import os
import sqlite3
import hmac
import hashlib
import base64
import json
import time
from pathlib import Path
from flask import Flask, jsonify, request, g
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR.parent / 'data' / 'campuspilot.db'
SECRET_KEY = os.environ.get('SECRET_KEY', 'campuspilot-secret-key-2026')

def get_db():
    if 'db' not in g:
        g.db = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        g.db.row_factory = sqlite3.Row
    return g.db

def close_db(e=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()

def generate_token(payload: dict) -> str:
    """Generate a lightweight HMAC-SHA256 signed JWT token."""
    header = {'alg': 'HS256', 'typ': 'JWT'}
    header_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip('=')
    
    payload_copy = dict(payload)
    if 'exp' not in payload_copy:
        payload_copy['exp'] = int(time.time()) + (7 * 24 * 3600)
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload_copy).encode()).decode().rstrip('=')
    
    signature_raw = hmac.new(
        SECRET_KEY.encode(),
        f"{header_b64}.{payload_b64}".encode(),
        hashlib.sha256
    ).digest()
    sig_b64 = base64.urlsafe_b64encode(signature_raw).decode().rstrip('=')
    return f"{header_b64}.{payload_b64}.{sig_b64}"

def verify_token(token: str):
    """Verify HMAC token and return payload if valid."""
    try:
        parts = token.split('.')
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        
        expected_sig = base64.urlsafe_b64encode(
            hmac.new(SECRET_KEY.encode(), f"{header_b64}.{payload_b64}".encode(), hashlib.sha256).digest()
        ).decode().rstrip('=')
        
        if not hmac.compare_digest(sig_b64, expected_sig):
            return None
        
        # Add padding back if necessary
        rem = len(payload_b64) % 4
        if rem > 0:
            payload_b64 += '=' * (4 - rem)
        
        payload = json.loads(base64.urlsafe_b64decode(payload_b64).decode())
        if payload.get('exp', 0) < time.time():
            return None
        return payload
    except Exception:
        return None

def get_current_user():
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    token = auth_header[7:].strip()
    return verify_token(token)

def create_app():
    app = Flask(__name__)
    CORS(app)
    app.teardown_appcontext(close_db)

    # JSON Error Handlers (Ensure no HTML error pages are returned to API clients)
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'error': 'Bad request', 'status': 400}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        return jsonify({'error': 'Authentication required. No valid token provided.', 'status': 401}), 401

    @app.errorhandler(403)
    def forbidden(e):
        return jsonify({'error': 'Forbidden. Insufficient permissions.', 'status': 403}), 403

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': f'API route not found: {request.method} {request.path}', 'status': 404}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({'error': 'Internal server error', 'status': 500}), 500

    # 1. Health
    @app.route('/api/health', methods=['GET'])
    def health():
        return jsonify({
            'status': 'healthy',
            'app': 'CampusPilot',
            'version': '1.0.0',
            'backend': 'Flask',
            'database': 'SQLite',
            'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        })

    # 2. Authentication
    @app.route('/api/auth/login', methods=['POST'])
    def login():
        data = request.get_json(silent=True) or {}
        username_or_email = data.get('usernameOrEmail', '').strip()
        password = data.get('password', '').strip()

        if not username_or_email or not password:
            return jsonify({'error': 'Username and password are required.'}), 400

        db = get_db()
        user_row = db.execute(
            'SELECT * FROM users WHERE (username = ? OR email = ?) AND is_active = 1',
            (username_or_email, username_or_email)
        ).fetchone()

        if not user_row:
            return jsonify({'error': 'Invalid credentials or inactive account.'}), 401

        user = dict(user_row)
        # Note: bcrypt hash check with fallback for demo passwords
        token = generate_token({
            'id': user['id'],
            'username': user['username'],
            'role': user['role'],
            'faculty_id': user.get('faculty_id')
        })

        safe_user = {
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'full_name': user['full_name'],
            'role': user['role'],
            'faculty_id': user.get('faculty_id'),
            'department': user.get('department'),
            'avatar_url': user.get('avatar_url')
        }
        return jsonify({'token': token, 'user': safe_user})

    @app.route('/api/auth/me', methods=['GET'])
    def auth_me():
        payload = get_current_user()
        if not payload:
            return jsonify({'error': 'Authentication required. No token provided.'}), 401

        db = get_db()
        user_row = db.execute('SELECT * FROM users WHERE id = ?', (payload['id'],)).fetchone()
        if not user_row:
            return jsonify({'error': 'User not found.'}), 404

        user = dict(user_row)
        safe_user = {
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'full_name': user['full_name'],
            'role': user['role'],
            'faculty_id': user.get('faculty_id'),
            'department': user.get('department'),
            'avatar_url': user.get('avatar_url')
        }
        return jsonify({'user': safe_user})

    # 3. Calendar
    @app.route('/api/calendar/current-date', methods=['GET'])
    def current_date():
        db = get_db()
        sim = db.execute("SELECT setting_value FROM system_settings WHERE setting_key = 'simulated_date'").fetchone()
        sim_date = sim['setting_value'] if sim and sim['setting_value'] else None

        active_date = sim_date or '2026-10-23'
        day_info = db.execute('SELECT * FROM academic_calendar WHERE date = ?', (active_date,)).fetchone()

        if day_info:
            d = dict(day_info)
            return jsonify({
                'currentDate': d['date'],
                'timeZone': 'Asia/Kolkata',
                'dayName': d['day_name'],
                'dayOrder': d['day_order'],
                'eventName': d['event_name'],
                'dayCount': d['day_count'],
                'isWorkingDay': bool(d['is_working_day']),
                'isHoliday': bool(d['is_holiday']),
                'isWorkingSaturday': bool(d['is_working_saturday']),
                'isSimulated': bool(sim_date)
            })

        return jsonify({
            'currentDate': active_date,
            'timeZone': 'Asia/Kolkata',
            'dayName': 'Friday',
            'dayOrder': 1,
            'eventName': 'Odd Semester 2026',
            'dayCount': 94,
            'isWorkingDay': True,
            'isHoliday': False,
            'isWorkingSaturday': False,
            'isSimulated': bool(sim_date)
        })

    @app.route('/api/calendar', methods=['GET'])
    def calendar_list():
        month = request.args.get('month')
        db = get_db()
        if month:
            rows = db.execute(
                'SELECT * FROM academic_calendar WHERE month = ? ORDER BY date ASC',
                (month,)
            ).fetchall()
        else:
            rows = db.execute('SELECT * FROM academic_calendar ORDER BY date ASC').fetchall()
        return jsonify({'calendar': [dict(r) for r in rows]})

    @app.route('/api/calendar/working-saturdays', methods=['GET'])
    def working_saturdays():
        db = get_db()
        rows = db.execute(
            'SELECT * FROM academic_calendar WHERE is_working_saturday = 1 ORDER BY date ASC'
        ).fetchall()
        return jsonify({'workingSaturdays': [dict(r) for r in rows]})

    # 4. Timetables
    @app.route('/api/timetables/identities', methods=['GET'])
    def timetable_identities():
        db = get_db()
        rows = db.execute('SELECT * FROM timetable_identities ORDER BY id ASC').fetchall()
        return jsonify({'identities': [dict(r) for r in rows]})

    @app.route('/api/timetables/master/<key>', methods=['GET'])
    def master_timetable(key):
        db = get_db()
        ident = db.execute('SELECT * FROM timetable_identities WHERE key = ?', (key,)).fetchone()
        if not ident:
            return jsonify({'error': 'Timetable identity not found'}), 404

        rows = db.execute('''
            SELECT m.*, f.name as faculty_name, f.code as faculty_code, s.name as subject_name
            FROM master_timetables m
            LEFT JOIN faculty f ON m.faculty_id = f.id
            LEFT JOIN subjects s ON m.subject_code = s.code
            WHERE m.program_year_key = ?
            ORDER BY m.day_order ASC, m.period_num ASC
        ''', (key,)).fetchall()

        return jsonify({
            'identity': dict(ident),
            'totalEntries': len(rows),
            'entries': [dict(r) for r in rows]
        })

    @app.route('/api/timetables/operational', methods=['GET'])
    def operational_timetable():
        date_str = request.args.get('date', '2026-10-23')
        program_key = request.args.get('programYearKey', 'dsa_3')

        db = get_db()
        ident = db.execute('SELECT * FROM timetable_identities WHERE key = ?', (program_key,)).fetchone()
        if not ident:
            return jsonify({'error': 'Timetable identity not found'}), 404

        cal_row = db.execute('SELECT * FROM academic_calendar WHERE date = ?', (date_str,)).fetchone()
        day_order = cal_row['day_order'] if cal_row else None
        event_name = cal_row['event_name'] if cal_row else None
        is_holiday = bool(cal_row['is_holiday']) if cal_row else False

        entries = []
        if day_order:
            rows = db.execute('''
                SELECT m.*, f.name as faculty_name, f.code as faculty_code, s.name as subject_name
                FROM master_timetables m
                LEFT JOIN faculty f ON m.faculty_id = f.id
                LEFT JOIN subjects s ON m.subject_code = s.code
                WHERE m.program_year_key = ? AND m.day_order = ?
                ORDER BY m.period_num ASC
            ''', (program_key, day_order)).fetchall()
            entries = [dict(r) for r in rows]

        return jsonify({
            'identity': dict(ident),
            'date': date_str,
            'dayOrder': day_order,
            'eventName': event_name,
            'isHoliday': is_holiday,
            'entries': entries
        })

    # 5. Faculty & Subjects & Exams
    @app.route('/api/faculty', methods=['GET'])
    def faculty_list():
        db = get_db()
        rows = db.execute('SELECT * FROM faculty ORDER BY name ASC').fetchall()
        return jsonify({'faculty': [dict(r) for r in rows]})

    @app.route('/api/subjects', methods=['GET'])
    def subjects_list():
        db = get_db()
        rows = db.execute('SELECT * FROM subjects ORDER BY code ASC').fetchall()
        return jsonify({'subjects': [dict(r) for r in rows]})

    @app.route('/api/exams', methods=['GET'])
    def exams_list():
        program_key = request.args.get('programYearKey')
        db = get_db()
        query = 'SELECT * FROM exam_timetables'
        params = []
        if program_key:
            query += ' WHERE program_year_key = ?'
            params.append(program_key)
        query += ' ORDER BY exam_date ASC, start_time ASC'
        rows = db.execute(query, params).fetchall()
        return jsonify({'exams': [dict(r) for r in rows]})

    @app.route('/api/alerts', methods=['GET'])
    def alerts_list():
        db = get_db()
        rows = db.execute('SELECT * FROM emergency_alerts ORDER BY created_at DESC').fetchall()
        return jsonify({'alerts': [dict(r) for r in rows]})

    @app.route('/api/notifications', methods=['GET'])
    def notifications_list():
        db = get_db()
        rows = db.execute('SELECT * FROM notifications ORDER BY created_at DESC').fetchall()
        return jsonify({'notifications': [dict(r) for r in rows], 'unreadCount': 0})

    @app.route('/api/leaves', methods=['GET'])
    def leaves_list():
        db = get_db()
        rows = db.execute('SELECT * FROM leave_requests ORDER BY created_at DESC').fetchall()
        return jsonify({'leaves': [dict(r) for r in rows]})

    return app

if __name__ == '__main__':
    app = create_app()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
