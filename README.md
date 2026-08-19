# DSA Mentor & Technical Interview Coach - Frontend (React + Vite)

A modern, dark-themed, glassmorphic React application for real-time technical interview coaching. Features WebRTC screen snip cropping, multi-language selector (C++, JavaScript, C#, Python, Java), syntax-highlighted code blocks, and multi-turn interview discussion.

---

## 🚀 Features

- **Live Screen Snip & Cropping**: Select your LeetCode/Codeforces window and crop the exact problem area with an interactive canvas.
- **Clipboard & Drag-and-Drop**: Simply press `Ctrl + V` anywhere to paste a screenshot.
- **Language Switcher**: Toggle between C++, JavaScript, C# (.NET), Python, and Java.
- **Structured 4-Section Output**:
  1. Problem Understanding & Intuition (Constraints, Edge Cases, Analogy)
  2. Clean Code Implementation (Optimal code with inline comments & copy button)
  3. Line-by-Line Breakdown (Syntax & DS choices)
  4. Complexity Analysis (Exact Big-O Time & Space justifications)
- **Interactive Multi-Turn Q&A**: Ask follow-up questions, request dry-runs with custom input arrays, or compare brute-force vs optimal trade-offs.
- **Session Archive**: Review previous sessions anytime.

---

## 🏃 Running the Frontend

```bash
# In Interview-frontend directory:
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.
The frontend is pre-configured with a Vite proxy pointing to backend API at `http://localhost:5059`.
