package main

import (
	"encoding/json"
	"errors"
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
	"regexp"
	"runtime"
	"sort"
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

var projectName = regexp.MustCompile(`^.+-[0-9a-f]{24}\.takidesign$`)

type agentFile struct {
	Name     string `json:"name"`
	Modified int64  `json:"modified"`
}

func agentFiles(w http.ResponseWriter, r *http.Request, executable string) {
	if r.Header.Get("X-TAKI-Client") != "editor" || (r.Header.Get("Sec-Fetch-Site") != "" && r.Header.Get("Sec-Fetch-Site") != "same-origin") {
		http.Error(w, "Origin", 403)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	home, err := os.UserHomeDir()
	if err != nil {
		http.Error(w, "Không tìm thấy thư mục người dùng", 500)
		return
	}
	folder := os.Getenv("TAKI_AGENT_OUTPUT")
	if folder == "" {
		folder = filepath.Join(home, "Documents", "TAKI Design", "Agent")
	}
	folder, err = filepath.Abs(folder)
	if err != nil {
		http.Error(w, "Không tìm thấy thư mục dự án", 500)
		return
	}
	root, err := os.OpenRoot(folder)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		http.Error(w, "Không thể đọc thư mục thiết kế của trợ lý", 500)
		return
	}
	if root != nil {
		defer root.Close()
	}
	if r.URL.Path == "/_taki_agent" {
		command := filepath.Join(filepath.Dir(executable), "..", "Agent", "TAKI-MCP.command")
		items := []agentFile{}
		if root != nil {
			dirs, e := fs.ReadDir(root.FS(), ".")
			if e != nil {
				http.Error(w, "Không đọc được danh sách dự án", 500)
				return
			}
			for _, de := range dirs {
				if !de.Type().IsRegular() || !projectName.MatchString(de.Name()) {
					continue
				}
				if info, e := de.Info(); e == nil {
					items = append(items, agentFile{de.Name(), info.ModTime().UnixMilli()})
				}
			}
			sort.Slice(items, func(i, j int) bool { return items[i].Modified > items[j].Modified })
			if len(items) > 30 {
				items = items[:30]
			}
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"command": command, "folder": folder, "files": items})
		return
	}
	name := strings.TrimPrefix(r.URL.Path, "/_taki_agent/")
	if root == nil || !fs.ValidPath(name) || strings.Contains(name, "/") || !projectName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	st, e := root.Lstat(name)
	if e != nil || !st.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	file, e := root.Open(name)
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()
	w.Header().Set("Content-Type", "application/octet-stream")
	http.ServeContent(w, r, name, st.ModTime(), file)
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
		if r.URL.Path == "/_taki_agent" || strings.HasPrefix(r.URL.Path, "/_taki_agent/") {
			agentFiles(w, r, executable)
			return
		}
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
