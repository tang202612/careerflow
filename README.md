# CareerFlow

个人求职台账全栈项目 — AI 截图录入 + 看板管理 + 面试时间线。

## 技术栈

- **后端**: Python FastAPI + SQLAlchemy 2.0 + PostgreSQL 17
- **前端**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **OCR**: 百度 AI 通用文字识别（高精度版）+ PIL 预处理
- **LLM**: DeepSeek API（岗位信息结构化提取）

## 功能

- **AI 截图录入** — 上传招聘截图，自动识别公司名、岗位名、工作地点
- **手动录入** — 传统表单录入
- **岗位管理** — 列表筛选、搜索、状态流转
- **面试时间线** — 多阶段面试节点 + 备注管理
- **数据分析** — Mini 日历视图 + 投递趋势统计

## 架构

```
用户上传截图
  → 前端 FormData 上传原始图片
  → 后端保存原始图片到磁盘（用于岗位详情展示）
  → PIL 预处理（宽度 > 1280 缩放 + 裁剪顶部 37.5%）
  → 百度 OCR API（仅识别顶部区域，加速解析）
  → DeepSeek LLM 提取 company_name / job_title / location
  → 返回预填表单 → 用户确认保存
```

## 快速开始

### 1. 环境要求

- Python 3.12+
- Node.js 20+
- Docker Desktop（PostgreSQL）

### 2. 启动数据库

```bash
docker compose up -d
```

默认连接：`postgresql://insur_user:insur_pass@localhost:5432/insur_jobtracker`

### 3. 启动后端

```bash
cd backend

python -m venv .venv
source .venv/Scripts/activate   # Windows
# source .venv/bin/activate     # macOS/Linux

pip install -r requirements.txt
cp .env.example .env            # 编辑填入 API Key
uvicorn main:app --reload --port 8000
```

API 文档：http://localhost:8000/docs

### 4. 启动前端

```bash
cd frontend

npm install
npm run dev
```

前端：http://localhost:3000

## 环境变量

`backend/.env` 需要配置：

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | PostgreSQL 连接串 |
| `LLM_API_KEY` | DeepSeek API Key |
| `LLM_API_BASE` | DeepSeek API 地址（默认 `https://api.deepseek.com`） |
| `LLM_MODEL` | 模型名称（如 `deepseek-v4-pro`） |
| `BAIDU_OCR_API_KEY` | 百度 OCR API Key |
| `BAIDU_OCR_SECRET_KEY` | 百度 OCR Secret Key |

## 项目结构

```
CareerFlow/
├── backend/
│   ├── main.py                 # FastAPI 应用入口 + CORS
│   ├── config.py               # Pydantic Settings（环境变量）
│   ├── database.py             # SQLAlchemy engine + session
│   ├── models.py               # ORM 模型
│   ├── schemas.py              # Pydantic 请求/响应模型
│   ├── requirements.txt        # Python 依赖
│   ├── .env.example            # 环境变量模板
│   ├── routers/
│   │   ├── jobs.py             # 岗位 CRUD + 备注 + 面试阶段
│   │   └── ai.py               # AI 截图上传 + OCR + LLM 提取
│   ├── services/
│   │   └── ai_service.py       # 百度 OCR + DeepSeek LLM + PIL 预处理
│   └── uploads/                # 截图存储目录
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx        # 岗位列表首页
│       │   ├── layout.tsx      # 根布局
│       │   ├── analytics/      # 数据分析页
│       │   └── job/[id]/       # 岗位详情页
│       ├── components/
│       │   └── AddJobModal.tsx  # AI/手动录入弹窗
│       ├── services/
│       │   └── api.ts          # API 客户端
│       └── lib/
│           └── types.ts        # TypeScript 类型定义
├── docker-compose.yml          # PostgreSQL 容器
└── README.md
```

## OCR 流程说明

1. **前端** 上传用户选择的原始图片文件
2. **后端** 将原始图片完整保存至 `uploads/`，供岗位详情页展示
3. **预处理**（仅对 OCR 输入，不影响原始文件）：
   - 宽度 > 1280px 时等比缩放至 1280px
   - 裁剪顶部 37.5%（公司名/岗位名/地点通常位于截图顶部）
   - RGBA → RGB 转换（JPEG 兼容）
4. **百度 OCR** 仅识别裁剪后的顶部区域
5. **DeepSeek LLM** 从 OCR 文本中提取 3 个字段
6. 原始截图始终保留，可在岗位详情页查看
