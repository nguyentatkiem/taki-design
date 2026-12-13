// TAKI DESIGN portable launcher. The official Electron runtime stays intact.
package main

import (
 "os"
 "os/exec"
 "path/filepath"
 "runtime"
)

func main() {
 executable, err := os.Executable()
 if err != nil { os.Exit(1) }
 root := filepath.Dir(executable)
 runtimePath := filepath.Join(root, "runtime", "electron.exe")
 appDir := filepath.Join(root,"application")
 if runtime.GOOS == "darwin" {
  resources := filepath.Join(root, "..", "Resources")
  runtimePath = filepath.Join(resources,"Electron.app","Contents","MacOS","Electron")
  appDir = filepath.Join(resources,"application")
 }
 args := []string{appDir}
 for _, candidate := range os.Args[1:] {
  full, err := filepath.Abs(candidate)
  if err == nil { if stat,err:=os.Stat(full);err==nil && stat.Mode().IsRegular(){ args=append(args,full) } }
 }
 cmd := exec.Command(runtimePath,args...)
 cmd.Dir = appDir
 if err=cmd.Run();err!=nil {os.Exit(1)}
}
