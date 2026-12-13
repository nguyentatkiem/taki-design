package main

import (
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const address = "127.0.0.1:4187"
const url = "http://" + address + "/"
var buildID = "8e89aa2"
const identity = "_taki_local_version"

func openBrowser() {
	if runtime.GOOS == "darwin" {
		if err := exec.Command("/usr/bin/open", "-a", "Google Chrome", url).Run(); err != nil {
			_ = exec.Command("/usr/bin/open", url).Run()
		}
	}
}

func sameServer() bool {
	client := &http.Client{Timeout: 2 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error { return http.ErrUseLastResponse }}
	response, err := client.Get(url + identity)
	if err != nil {
		return false
	}
	defer response.Body.Close()
	data, err := io.ReadAll(io.LimitReader(response.Body, 100))
	return err == nil && response.StatusCode == http.StatusOK && string(data) == "TAKI DESIGN "+buildID
}

func run() error {
	executable, err := os.Executable()
	if err != nil {
		return err
	}
	folder := filepath.Join(filepath.Dir(executable), "..", "Web")
	root, err := os.OpenRoot(folder)
	if err != nil {
		return fmt.Errorf("hãy giải nén toàn bộ gói và giữ thư mục Web bên cạnh Launcher")
	}
	defer root.Close()
	if _, err = fs.Stat(root.FS(), "index.html"); err != nil {
		return fmt.Errorf("thiếu Web/index.html trong gói đã giải nén")
	}

	listener, err := net.Listen("tcp4", address)
	if err != nil {
		if sameServer() {
			fmt.Println("TAKI DESIGN đang chạy tại", url)
			openBrowser()
			return nil
		}
		return fmt.Errorf("không mở được cổng 4187. Nếu phiên bản cũ của TAKI DESIGN đang chạy, hãy dừng nó rồi mở lại")
	}
	defer listener.Close()
	static := http.FileServerFS(root.FS())
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address && r.Host != "localhost:4187" {
			http.Error(w, "Host", http.StatusBadRequest)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		if r.URL.Path == "/"+identity {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			io.WriteString(w, "TAKI DESIGN "+buildID)
			return
		}
		if r.URL.Path != "/" {
			name := strings.TrimPrefix(r.URL.Path, "/")
			st, e := fs.Stat(root.FS(), name)
			if e != nil || !st.Mode().IsRegular() {
				http.NotFound(w, r)
				return
			}
		}
		switch path.Ext(r.URL.Path) {
		case ".js", ".mjs":
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		case ".css":
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		case ".wasm":
			w.Header().Set("Content-Type", "application/wasm")
		}
		static.ServeHTTP(w, r)
	})
	fmt.Println("TAKI DESIGN đang chạy tại", url)
	fmt.Println("Giữ cửa sổ này trong lúc sử dụng. Khi dùng xong, nhấn Control+C để dừng.")
	go openBrowser()
	return (&http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second}).Serve(listener)
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
