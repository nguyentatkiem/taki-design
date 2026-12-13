package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode"
)

func randomID(size int) (string, error) {
	b := make([]byte, size)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func chromePath() (string, error) {
	if configured := os.Getenv("TAKI_CHROME"); configured != "" {
		return exec.LookPath(configured)
	}
	home, _ := os.UserHomeDir()
	for _, base := range []string{"/Applications", filepath.Join(home, "Applications")} {
		for _, name := range []string{"Google Chrome", "Chromium"} {
			file := filepath.Join(base, name+".app", "Contents", "MacOS", name)
			if p, err := exec.LookPath(file); err == nil {
				return p, nil
			}
		}
	}
	for _, name := range []string{"google-chrome", "chromium", "chromium-browser"} {
		if p, err := exec.LookPath(name); err == nil {
			return p, nil
		}
	}
	return "", errors.New("không tìm thấy Google Chrome hoặc Chromium. Cài trình duyệt hoặc đặt TAKI_CHROME tới tệp thực thi")
}

func fileTitle(s string) string {
	out := make([]rune, 0, 48)
	for _, c := range s {
		if len(out) >= 48 {
			break
		}
		if unicode.IsLetter(c) || unicode.IsDigit(c) {
			out = append(out, c)
		} else if len(out) > 0 && out[len(out)-1] != '-' {
			out = append(out, '-')
		}
	}
	if len(out) == 0 {
		return "Thiet-ke"
	}
	return strings.TrimRight(string(out), "-")
}

// Stage the bytes in the target directory. Only a complete native project gets
// a visible filename, even if the renderer or its caller disconnects mid-save.
func saveProject(w http.ResponseWriter, r *http.Request, dir string) {
	title, err := url.PathUnescape(r.Header.Get("X-TAKI-Title"))
	if err != nil || len(title) > 1024 {
		http.Error(w, "Tên dự án không hợp lệ", 400)
		return
	}
	src := bufio.NewReader(http.MaxBytesReader(w, r.Body, 64<<20))
	if magic, err := src.Peek(8); err != nil || !bytes.HasPrefix(magic, []byte("TAVLA1\n")) {
		http.Error(w, "Tệp thiết kế không hợp lệ", 400)
		return
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		http.Error(w, "Không mở được thư mục lưu thiết kế", 500)
		return
	}
	tmp, err := os.CreateTemp(dir, ".taki-writing-*")
	if err != nil {
		http.Error(w, "Không tạo được tệp", 500)
		return
	}
	defer os.Remove(tmp.Name())
	_, writeErr := io.Copy(tmp, src)
	if writeErr == nil {
		writeErr = tmp.Sync()
	}
	closeErr := tmp.Close()
	if writeErr != nil || closeErr != nil || r.Context().Err() != nil {
		http.Error(w, "Không ghi được đầy đủ tệp", 500)
		return
	}
	id, err := randomID(12)
	if err != nil {
		http.Error(w, "Không tạo được mã dự án", 500)
		return
	}
	path := filepath.Join(dir, fileTitle(title)+"-"+id+".takidesign")
	if err = os.Rename(tmp.Name(), path); err != nil {
		http.Error(w, "Không hoàn tất được tệp", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"path": path, "uri": (&url.URL{Scheme: "file", Path: path}).String()})
}

func run(parent context.Context) error {
	ctx, cancel := context.WithCancel(parent)
	defer cancel()
	chrome, err := chromePath()
	if err != nil {
		return err
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	web, err := os.OpenRoot(filepath.Join(filepath.Dir(exe), "..", "Web"))
	if err != nil {
		return errors.New("thiếu thư mục Web của gói TAKI DESIGN")
	}
	defer web.Close()
	if _, err = fs.Stat(web.FS(), "agent.html"); err != nil {
		return errors.New("thiếu bộ xử lý Agent trong thư mục Web")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	folder := os.Getenv("TAKI_AGENT_OUTPUT")
	if folder == "" {
		folder = filepath.Join(home, "Documents", "TAKI Design", "Agent")
	}
	folder, err = filepath.Abs(folder)
	if err != nil {
		return err
	}

	profile, err := os.MkdirTemp("", "taki-agent-chrome-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(profile)
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer ln.Close()
	host := ln.Addr().String()
	token, err := randomID(32)
	if err != nil {
		return err
	}
	in := make(chan []byte, 16)
	end := make(chan error, 3)
	ready := make(chan struct{})
	var started sync.Once
	var stdout sync.Mutex
	write := func(data []byte) error {
		stdout.Lock()
		defer stdout.Unlock()
		_, err := os.Stdout.Write(append(data, '\n'))
		return err
	}
	go func() {
		scanner := bufio.NewScanner(os.Stdin)
		scanner.Buffer(make([]byte, 65536), 1<<20)
		for scanner.Scan() {
			line := bytes.Clone(scanner.Bytes())
			if !json.Valid(line) {
				if err := write([]byte(`{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}`)); err != nil {
					end <- err
					return
				}
				continue
			}
			select {
			case in <- line:
			case <-ctx.Done():
				return
			}
		}
		end <- scanner.Err()
	}()
	_ = mime.AddExtensionType(".js", "text/javascript; charset=utf-8")
	_ = mime.AddExtensionType(".mjs", "text/javascript; charset=utf-8")
	static := http.FileServerFS(web.FS())
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host {
			http.Error(w, "Host", 400)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if !strings.HasPrefix(r.URL.Path, "/_session/") {
			if r.Method != "GET" && r.Method != "HEAD" {
				http.Error(w, "Method", 405)
				return
			}
			st, err := fs.Stat(web.FS(), strings.TrimPrefix(r.URL.Path, "/"))
			if err != nil || !st.Mode().IsRegular() {
				http.NotFound(w, r)
				return
			}
			static.ServeHTTP(w, r)
			return
		}
		if r.Method != "POST" || r.Header.Get("Authorization") != "Bearer "+token {
			http.Error(w, "Session", 403)
			return
		}
		switch r.URL.Path {
		case "/_session/next":
			started.Do(func() { close(ready) })
			select {
			case data := <-in:
				w.Header().Set("Content-Type", "application/json")
				w.Write(data)
			case <-r.Context().Done():
			case <-ctx.Done():
			case <-time.After(20 * time.Second):
				w.WriteHeader(204)
			}
		case "/_session/send":
			data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 4<<20))
			if err != nil || !json.Valid(data) {
				http.Error(w, "Message", 400)
				return
			}
			if err = write(data); err != nil {
				select {
				case end <- err:
				case <-ctx.Done():
				}
				return
			}
			w.WriteHeader(204)
		case "/_session/save":
			saveProject(w, r, folder)
		case "/_session/error":
			data, _ := io.ReadAll(http.MaxBytesReader(w, r.Body, 1024))
			select {
			case end <- fmt.Errorf("lỗi bộ xử lý MCP: %s", data):
			case <-ctx.Done():
			}
			w.WriteHeader(204)
		default:
			http.NotFound(w, r)
		}
	})
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second}
	defer server.Close()
	go func() {
		if e := server.Serve(ln); e != nil && !errors.Is(e, http.ErrServerClosed) {
			end <- e
		}
	}()
	cmd := exec.Command(chrome, "--headless", "--disable-background-networking", "--disable-component-update", "--disable-default-apps", "--disable-extensions", "--disable-sync", "--no-first-run", "--no-default-browser-check", "--user-data-dir="+profile, "http://"+host+"/agent.html#"+token)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err = cmd.Start(); err != nil {
		return err
	}
	done := make(chan struct{})
	go func() {
		err := cmd.Wait()
		close(done)
		if err == nil {
			err = errors.New("trình duyệt Agent đã đóng")
		}
		select {
		case end <- err:
		case <-ctx.Done():
		}
	}()
	defer func() {
		cancel()
		_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGTERM)
		select {
		case <-done:
		case <-time.After(2 * time.Second):
			_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
			<-done
		}
	}()
	timer := time.NewTimer(60 * time.Second)
	defer timer.Stop()
	select {
	case <-ready:
	case <-ctx.Done():
		return nil
	case e := <-end:
		return e
	case <-timer.C:
		return errors.New("Chrome chưa mở được bộ xử lý TAKI Agent trong 60 giây")
	}
	select {
	case e := <-end:
		return e
	case <-ctx.Done():
		return nil
	}
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx); err != nil {
		log.Fatal(err)
	}
}
