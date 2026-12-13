"""Khởi chạy TAKI DESIGN tại địa chỉ cố định trên máy cá nhân (Python 3)."""
import functools
import http.server
import pathlib
import threading
import webbrowser

directory = pathlib.Path(__file__).resolve().parent / "Web"
url = "http://127.0.0.1:4187/"
class StaticHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

if __name__ == "__main__":
    if not (directory / "index.html").is_file():
        raise SystemExit("Hãy giải nén cả gói trước khi chạy.")
    try:
        server = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 4187), functools.partial(StaticHandler, directory=directory)
        )
    except OSError as err:
        raise SystemExit(f"Không mở được cổng 4187. Kiểm tra cửa sổ TAKI DESIGN đang chạy. {err}")
    print("Đang mở TAKI DESIGN tại", url, flush=True)
    print("Nhấn Ctrl+C để đóng máy chủ.")
    threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
