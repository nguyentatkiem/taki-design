"""Build a portable macOS localhost bundle from the compiled web app."""
import argparse
import hashlib
import os
import shutil
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


SOURCE = Path(__file__).resolve().parent
DIST = SOURCE.parents[1] / "dist"
PREFIX = "TAKI_Design_Localhost"


def add_executable(bundle, source, destination):
    info = ZipInfo.from_file(source, destination)
    info.create_system = 3
    info.external_attr = 0o100755 << 16
    info.compress_type = ZIP_DEFLATED
    with source.open("rb") as data, bundle.open(info, "w") as entry:
        shutil.copyfileobj(data, entry)


def package(output, video_example=None):
    web = DIST / "app"
    if web in output.parents:
        raise SystemExit("Chọn nơi lưu ZIP bên ngoài dist/app.")
    if not (web / "index.html").is_file() or not (web / "sw.js").is_file():
        raise SystemExit("Chạy npm run build trước khi đóng gói.")
    # The generated worker includes the hashes of all shipped web assets.
    build_id = hashlib.sha256((web / "sw.js").read_bytes()).hexdigest()[:16]
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        staging = Path(temp)
        archive = staging / "package.zip"
        with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=3) as bundle:
            add_executable(bundle, SOURCE / "Mo_TAKI.command", f"{PREFIX}/Mo_TAKI.command")
            add_executable(bundle, SOURCE / "TAKI-MCP.command", f"{PREFIX}/Agent/TAKI-MCP.command")
            for name in ("Chay_Web.py", "BAT_DAU.txt"):
                bundle.write(SOURCE / name, f"{PREFIX}/{name}")
            bundle.write(SOURCE / "AI_Sales_2027.takidesign", f"{PREFIX}/Vi_du/AI_Sales_2027.takidesign")
            if video_example:
                for suffix in (".mp4", ".takidesign"):
                    file = video_example / ("TAKI_AI_Sales_Ba_Canh" + suffix)
                    bundle.write(file, f"{PREFIX}/Vi_du/{file.name}")
            for arch in ("arm64", "amd64"):
                binary = staging / f"server-{arch}"
                env = dict(os.environ, GOOS="darwin", GOARCH=arch, CGO_ENABLED="0", GO111MODULE="off")
                subprocess.run(["go", "build", "-trimpath", "-ldflags",
                                f"-s -w -X main.buildID={build_id}", "-o", str(binary),
                                str(SOURCE / "main.go")], check=True, env=env)
                add_executable(bundle, binary, f"{PREFIX}/Launcher/{binary.name}")
                agent = staging / f"taki-agent-{arch}"
                subprocess.run(["go", "build", "-trimpath", "-ldflags", "-s -w", "-o", str(agent),
                                str(SOURCE / "agent/main.go")], check=True, env=env)
                add_executable(bundle, agent, f"{PREFIX}/Agent/{agent.name}")
            for file in sorted(web.rglob("*")):
                if file.is_file():
                    bundle.write(file, f"{PREFIX}/Web/{file.relative_to(web).as_posix()}")
        os.replace(archive, output)
    print(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=DIST / "TAKI_Design_Localhost_Mac.zip")
    parser.add_argument("--video-example", type=Path, help="Thư mục chứa dự án ba cảnh và MP4 đã kiểm thử")
    args = parser.parse_args()
    package(args.output.resolve(), args.video_example)
