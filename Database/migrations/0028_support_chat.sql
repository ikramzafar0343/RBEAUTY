-- Support assistant + live chat (F1): conversations, messages, attachments, the assistant's FAQ,
-- unmatched questions, saved replies, settings and admin-managed AI providers.

CREATE TABLE support_conversation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SHA-256 of the visitor's random chat token (the token itself only lives in an httpOnly cookie).
  visitor_token_hash text NOT NULL,
  customer_name text NOT NULL DEFAULT '' CHECK (char_length(customer_name) <= 120),
  customer_email text NOT NULL DEFAULT '' CHECK (char_length(customer_email) <= 254),
  customer_phone text NOT NULL DEFAULT '' CHECK (char_length(customer_phone) <= 32),
  status text NOT NULL DEFAULT 'bot' CHECK (
    status IN ('bot', 'waiting', 'assigned', 'waiting_customer', 'resolved', 'closed')
  ),
  resolved_by text CHECK (resolved_by IN ('assistant', 'staff', 'customer', 'system')),
  bot_message_count integer NOT NULL DEFAULT 0 CHECK (bot_message_count >= 0),
  handoff_reason text,
  handoff_summary text,
  assigned_to uuid REFERENCES account (id) ON DELETE SET NULL,
  verified_order_number text,
  rating text CHECK (rating IN ('good', 'bad')),
  rating_comment text CHECK (char_length(rating_comment) <= 500),
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_customer_message_at timestamptz,
  customer_read_at timestamptz,
  staff_read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1
);

CREATE INDEX support_conversation_visitor_idx ON support_conversation (visitor_token_hash, created_at DESC);
CREATE INDEX support_conversation_inbox_idx ON support_conversation (status, last_message_at DESC);
CREATE INDEX support_conversation_assignee_idx ON support_conversation (assigned_to, last_message_at DESC)
  WHERE assigned_to IS NOT NULL;

CREATE TABLE support_message (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES support_conversation (id) ON DELETE CASCADE,
  -- Browser-generated id: a retried send never posts twice.
  client_message_id uuid,
  author text NOT NULL CHECK (author IN ('customer', 'assistant', 'staff', 'system')),
  staff_id uuid REFERENCES account (id) ON DELETE SET NULL,
  staff_name text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 4000),
  -- Product/order cards and quick replies rendered by the widget (assistant messages only).
  payload jsonb,
  internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT support_message_client_unique UNIQUE (conversation_id, client_message_id),
  CONSTRAINT support_message_internal_staff CHECK (NOT internal OR author = 'staff')
);

CREATE INDEX support_message_conversation_idx ON support_message (conversation_id, created_at, id);

CREATE TABLE support_attachment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES support_conversation (id) ON DELETE CASCADE,
  message_id uuid REFERENCES support_message (id) ON DELETE CASCADE,
  uploaded_by text NOT NULL CHECK (uploaded_by IN ('customer', 'staff')),
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  storage_name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX support_attachment_message_idx ON support_attachment (message_id);
CREATE INDEX support_attachment_conversation_idx ON support_attachment (conversation_id, created_at);

CREATE TABLE support_faq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL CHECK (char_length(question) BETWEEN 3 AND 200),
  phrasings text[] NOT NULL DEFAULT '{}',
  answer text NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 2000),
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- What customers asked that the assistant could not match (admin adds FAQ answers from it).
CREATE TABLE support_unmatched_question (
  id bigserial PRIMARY KEY,
  conversation_id uuid REFERENCES support_conversation (id) ON DELETE SET NULL,
  question text NOT NULL CHECK (char_length(question) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX support_unmatched_question_created_idx ON support_unmatched_question (created_at DESC);

CREATE TABLE support_saved_reply (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ai_provider (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  kind text NOT NULL CHECK (kind IN ('groq', 'gemini', 'deepseek', 'openai_compatible')),
  base_url text NOT NULL CHECK (base_url ~ '^https://'),
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 120),
  api_key_enc text NOT NULL,
  api_key_last4 text NOT NULL DEFAULT '',
  timeout_ms integer NOT NULL DEFAULT 4000 CHECK (timeout_ms BETWEEN 1000 AND 15000),
  max_tokens integer NOT NULL DEFAULT 300 CHECK (max_tokens BETWEEN 50 AND 1000),
  daily_cap integer NOT NULL DEFAULT 500 CHECK (daily_cap BETWEEN 1 AND 100000),
  usage_day date NOT NULL DEFAULT CURRENT_DATE,
  requests_today integer NOT NULL DEFAULT 0,
  failures_today integer NOT NULL DEFAULT 0,
  total_latency_ms_today bigint NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE support_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  widget_enabled boolean NOT NULL DEFAULT true,
  assistant_enabled boolean NOT NULL DEFAULT true,
  greeting text NOT NULL DEFAULT 'Hi! I''m the RBEAUTY assistant. Ask about products, delivery, returns or your order — or tap "Talk to a person".'
    CHECK (char_length(greeting) BETWEEN 1 AND 400),
  handoff_threshold integer NOT NULL DEFAULT 10 CHECK (handoff_threshold BETWEEN 1 AND 50),
  email_on_reply boolean NOT NULL DEFAULT true,
  ai_enabled boolean NOT NULL DEFAULT false,
  active_provider_id uuid REFERENCES ai_provider (id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_settings_ai_needs_provider CHECK (NOT ai_enabled OR active_provider_id IS NOT NULL)
);

INSERT INTO support_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO support_faq (question, phrasings, answer, sort_order) VALUES
  ('How do I pay?', ARRAY['payment', 'pay', 'card', 'cash on delivery', 'cod'],
   'You can pay by card at checkout, or cash on delivery where it is offered. The options available to you are shown on the checkout page.', 10),
  ('How long does delivery take?', ARRAY['delivery time', 'shipping time', 'when will it arrive', 'how long'],
   'Orders usually arrive within a few working days depending on your city. You get a tracking link as soon as your order ships.', 20),
  ('Can I return or exchange an item?', ARRAY['return', 'exchange', 'refund', 'send back'],
   'Yes — see our Returns page for the window and conditions. Start a chat with the team if you want to arrange a return.', 30)
ON CONFLICT DO NOTHING;
