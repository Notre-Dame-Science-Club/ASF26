#!/usr/bin/env python3
"""
zip_ignore_gitignore.py

Zip up all files in a directory, excluding anything matched by that
directory's .gitignore file (and always excluding the .git folder itself).

Usage:
    python zip_ignore_gitignore.py [SOURCE_DIR] [OUTPUT_ZIP]

Examples:
    python zip_ignore_gitignore.py
        # zips the current directory into archive.zip

    python zip_ignore_gitignore.py ./myproject
        # zips ./myproject into myproject.zip

    python zip_ignore_gitignore.py ./myproject build.zip
        # zips ./myproject into build.zip

Notes:
    - If the "pathspec" package is installed, real gitignore syntax is used
      (negation with "!", "**" globs, directory-only patterns, etc.) which
      matches git's own behavior closely.
      Install it with:  pip install pathspec
    - If "pathspec" is not installed, a simplified fnmatch-based fallback is
      used instead. It handles the common cases (plain names, *, ?, and
      trailing-slash directory patterns) but does not fully implement
      gitignore's "**" and negation semantics.
"""

import fnmatch
import os
import sys
import zipfile

try:
    import pathspec  # type: ignore
    HAVE_PATHSPEC = True
except ImportError:
    HAVE_PATHSPEC = False


def load_gitignore_patterns(gitignore_path):
    """Read a .gitignore file and return a list of non-empty, non-comment lines."""
    if not os.path.isfile(gitignore_path):
        return []
    with open(gitignore_path, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
    patterns = []
    for line in lines:
        line = line.rstrip("\n")
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        patterns.append(line)
    return patterns


def build_matcher(root, patterns):
    """
    Return a function `is_ignored(rel_path, is_dir) -> bool` that tells whether
    a path (relative to `root`, using forward slashes) should be excluded.
    """
    # Always ignore the .git directory itself.
    patterns = list(patterns)

    if HAVE_PATHSPEC:
        spec = pathspec.PathSpec.from_lines("gitwildmatch", patterns)

        def is_ignored(rel_path, is_dir):
            if rel_path == ".git" or rel_path.startswith(".git/"):
                return True
            check_path = rel_path + "/" if is_dir else rel_path
            return spec.match_file(check_path)

        return is_ignored

    # --- Fallback matcher (fnmatch-based, simplified gitignore semantics) ---
    compiled = []
    for pat in patterns:
        dir_only = pat.endswith("/")
        p = pat[:-1] if dir_only else pat
        anchored = p.startswith("/")
        if anchored:
            p = p[1:]
        compiled.append((p, dir_only, anchored))

    def is_ignored(rel_path, is_dir):
        if rel_path == ".git" or rel_path.startswith(".git/"):
            return True

        name = os.path.basename(rel_path)
        for p, dir_only, anchored in compiled:
            if dir_only and not is_dir:
                continue
            if anchored:
                if fnmatch.fnmatch(rel_path, p):
                    return True
            else:
                if fnmatch.fnmatch(name, p) or fnmatch.fnmatch(rel_path, p) or fnmatch.fnmatch(rel_path, "*/" + p):
                    return True
        return False

    return is_ignored


def collect_files(root, is_ignored):
    """Walk `root` and return a list of file paths (relative, forward-slash) to include."""
    included = []
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root)
        rel_dir = "" if rel_dir == "." else rel_dir.replace(os.sep, "/")

        # Filter directories in-place so os.walk doesn't descend into ignored ones.
        kept_dirs = []
        for d in dirnames:
            rel_path = f"{rel_dir}/{d}" if rel_dir else d
            if is_ignored(rel_path, True):
                continue
            kept_dirs.append(d)
        dirnames[:] = kept_dirs

        for fname in filenames:
            rel_path = f"{rel_dir}/{fname}" if rel_dir else fname
            if is_ignored(rel_path, False):
                continue
            included.append(rel_path)

    return included


def main():
    args = sys.argv[1:]
    source_dir = args[0] if len(args) >= 1 else "."
    source_dir = os.path.abspath(source_dir)

    if not os.path.isdir(source_dir):
        print(f"Error: '{source_dir}' is not a directory.", file=sys.stderr)
        sys.exit(1)

    default_zip_name = os.path.basename(source_dir.rstrip(os.sep)) or "archive"
    output_zip = args[1] if len(args) >= 2 else f"{default_zip_name}.zip"
    output_zip = os.path.abspath(output_zip)

    gitignore_path = os.path.join(source_dir, ".gitignore")
    patterns = load_gitignore_patterns(gitignore_path)

    if not HAVE_PATHSPEC:
        print("Note: 'pathspec' not installed, using simplified gitignore matching.")
        print("      For full gitignore semantics run: pip install pathspec\n")

    is_ignored = build_matcher(source_dir, patterns)
    files = collect_files(source_dir, is_ignored)

    if not files:
        print("Warning: no files found to zip (check your .gitignore / directory).")

    os.makedirs(os.path.dirname(output_zip) or ".", exist_ok=True)
    with zipfile.ZipFile(output_zip, "w", zipfile.ZIP_DEFLATED) as zf:
        for rel_path in files:
            abs_path = os.path.join(source_dir, rel_path)
            zf.write(abs_path, arcname=rel_path)

    print(f"Zipped {len(files)} file(s) from '{source_dir}' into '{output_zip}'.")


if __name__ == "__main__":
    main()