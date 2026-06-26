import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolInvocationBadge, getLabel } from "../ToolInvocationBadge";

afterEach(() => {
  cleanup();
});

// --- getLabel unit tests ---

test("getLabel: str_replace_editor create → Creating {filename}", () => {
  expect(getLabel("str_replace_editor", { command: "create", path: "/App.jsx" })).toBe("Creating App.jsx");
});

test("getLabel: str_replace_editor str_replace → Editing {filename}", () => {
  expect(getLabel("str_replace_editor", { command: "str_replace", path: "/components/Card.jsx" })).toBe("Editing Card.jsx");
});

test("getLabel: str_replace_editor insert → Editing {filename}", () => {
  expect(getLabel("str_replace_editor", { command: "insert", path: "/App.jsx" })).toBe("Editing App.jsx");
});

test("getLabel: str_replace_editor view → Reading {filename}", () => {
  expect(getLabel("str_replace_editor", { command: "view", path: "/index.js" })).toBe("Reading index.js");
});

test("getLabel: str_replace_editor unknown command → Working on {filename}", () => {
  expect(getLabel("str_replace_editor", { command: "undo_edit", path: "/App.jsx" })).toBe("Working on App.jsx");
});

test("getLabel: str_replace_editor missing path → falls back to tool name", () => {
  expect(getLabel("str_replace_editor", {})).toBe("str_replace_editor");
});

test("getLabel: file_manager rename with new_path → Renaming a → b", () => {
  expect(getLabel("file_manager", { command: "rename", path: "/old.jsx", new_path: "/new.jsx" })).toBe("Renaming old.jsx → new.jsx");
});

test("getLabel: file_manager rename without new_path → Renaming {filename}", () => {
  expect(getLabel("file_manager", { command: "rename", path: "/Button.jsx" })).toBe("Renaming Button.jsx");
});

test("getLabel: file_manager delete → Deleting {filename}", () => {
  expect(getLabel("file_manager", { command: "delete", path: "/Button.jsx" })).toBe("Deleting Button.jsx");
});

test("getLabel: file_manager missing path → falls back to tool name", () => {
  expect(getLabel("file_manager", {})).toBe("file_manager");
});

test("getLabel: unknown tool name → returns tool name", () => {
  expect(getLabel("some_other_tool", { command: "foo" })).toBe("some_other_tool");
});

test("getLabel: extracts filename from nested path", () => {
  expect(getLabel("str_replace_editor", { command: "create", path: "/a/b/c/MyComponent.tsx" })).toBe("Creating MyComponent.tsx");
});

// --- Component rendering tests ---

test("shows green dot when state is result", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="result" />
  );
  expect(container.querySelector(".bg-emerald-500")).toBeTruthy();
  expect(container.querySelector(".animate-spin")).toBeNull();
});

test("shows spinner when state is call", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="call" />
  );
  expect(container.querySelector(".animate-spin")).toBeTruthy();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("shows spinner when state is partial-call", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="partial-call" />
  );
  expect(container.querySelector(".animate-spin")).toBeTruthy();
});

test("renders friendly label text in the badge", () => {
  render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "str_replace", path: "/Card.jsx" }} state="result" />
  );
  expect(screen.getByText("Editing Card.jsx")).toBeDefined();
});

test("renders tool name as fallback for unknown tools", () => {
  render(
    <ToolInvocationBadge toolName="unknown_tool" args={{}} state="result" />
  );
  expect(screen.getByText("unknown_tool")).toBeDefined();
});
