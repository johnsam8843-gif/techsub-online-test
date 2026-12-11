# TechSub Marketing Agent — FREE online test setup

**What this is:** a test copy of your TechSub dashboard, running online for free so you can open it from any browser and click around. **Test only. $0. No card.**

**What it is NOT:** it is not your main Muse dashboard, it does not talk to Muse AI by itself, it does not run live ads, it does not connect to Facebook or WordPress, and it does not send emails. Products you add here do **not** appear in your Muse dashboard, and products in Muse do **not** appear here. When you want real work done, use Muse chat as normal.

**What you need (all free):**
1. A GitHub account (free) — to hold the test code so Render can read it.
2. A Render account (free) — to run the website.
3. A Neon account (free) — for the test database.

No account has been created for you. Nothing has been paid for. You create these yourself below.

---

## Step 0 — Put the test code on GitHub (about 5 minutes)

1. Go to **github.com** and sign in (or create a free account).
2. Click **New repository**. Name it `techsub-online-test`. Leave it Public. Click **Create repository**.
3. On the new repository page, click **uploading an existing file**.
4. Upload **all the files in the `online-test` folder** I prepared for you (server.js, package.json, package-lock.json, render.yaml, schema.sql, SETUP.md, README.md, .env.example, .gitignore, and the `public` folder with index.html inside it). **Do NOT upload the `node_modules` folder** if you see one — Render installs those itself.

You now have the code on GitHub. Render will read it from there.

## Step 1 — Create the free Neon database (about 5 minutes)

1. Go to **neon.tech** and click **Sign up** (free — use your email or GitHub).
2. Click **Create a project**. Name it `techsub-test`. Pick any region. Click **Create**.
3. Neon shows you a **connection string**. It looks like this (yours will be different):
   `postgresql://yourname:yourpassword@yourhost.neon.tech/yourdb?sslmode=require`
4. **Copy it and keep it safe. Do not paste it in chat, and do not send it to anyone.**
5. Optional: in Neon, open the **SQL Editor**, paste the contents of the `schema.sql` file from the test folder, and click **Run**. This makes one small empty test table. You can skip this — the test still works without it.

## Step 2 — Create the free Render website (about 10 minutes)

1. Go to **dashboard.render.com** and sign up / sign in (free — use your email or GitHub).
2. Click **New +** then **Web Service**.
3. Connect your GitHub account when Render asks, and pick the repository `techsub-online-test`.
4. Fill in these exact values:
   - **Name:** `techsub-online-test`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Plan:** **Free** (make sure it says Free — do not pick Starter or any paid plan)
5. Under **Environment Variables**, click **Add Environment Variable**:
   - **Key:** `DATABASE_URL`
   - **Value:** paste the Neon connection string you copied in Step 1.
   - Click **Save**.
6. Still under **Environment Variables**, click **Add Environment Variable** again — this is the login password for the test site:
   - **Key:** `TEST_LOGIN_PASSWORD`
   - **Value:** choose a strong password yourself — something long that only you know. Type it in yourself in the Render dashboard.
   - Click **Save**.
   - **Do NOT send this password to Muse in chat, and do NOT put it in any file.** Muse must never see it. If you forget it, you can change it here in Render any time (then redeploy) — there is no "forgot password" on the test site.
   - If you skip this step, the site will still deploy, but nobody can log in: the login page will say the owner still needs to set the password.
7. Click **Create Web Service**. Render will build it (a few minutes). Wait until it says **Live**.

## Step 3 — Open your test website

Your website address will look like this:
**`https://techsub-online-test.onrender.com`**

That is the *pattern* — Render gives you the exact address on the service page. If that name is already taken, Render will add a small suffix; use whatever address Render shows you.

Open it in your browser. You will first see a login page: **TECHSUB MARKETING AGENT — "Enter password to continue"**. Type the `TEST_LOGIN_PASSWORD` you set in Step 2 and click **Log in**. Then you will see the same TechSub front page: TECHSUB MARKETING AGENT, BUILD - Run Ads and Scale, Welcome, and What are you doing today?

Anyone else who opens the address sees only that login page — no dashboard, no products, no results — until they type the password. To log out, use the **Log out** button at the top of the dashboard. The login lasts 24 hours, then you log in again. After 5 wrong passwords in 5 minutes from the same place, logins are locked out for 5 minutes.

To check the test is healthy, open **`https://techsub-online-test.onrender.com/health`** — it should show `{"ok":true,...}`. That one page stays public on purpose, so Render can check the site is alive.
To check the database, first log in, then open **`/api/status`** on the same address — it will say whether Neon is connected. It never shows your password. Without logging in, `/api/status` is denied.

---

## What to expect on the free plans (the limits)

- **Render Free sleeps.** If nobody opens the site for **15 minutes**, it goes to sleep. The next person who opens it waits **about 1 minute** while it wakes up. That is normal on free.
- **750 free hours a month.** That covers one website running all month, so you should not run out for one test site.
- **Neon Free sleeps too.** After **5 minutes** with no database use, it scales to zero. The first click after that is slow, then it is normal.
- **Neon Free is small: 1GB of storage per project.** Plenty for a test. There are no real backups on the free plan, so do not put anything important only in this test.
- **No email from the test.** Render Free blocks normal email ports. This test sends no email anyway.
- **If the site is down, check Render first.** In the Render dashboard, open the service and look at **Logs**. If it says the build failed, it is usually the Build/Start command — check they are exactly `npm install` and `node server.js`.

## If you want to stop the test

In Render, open the service and click **Suspend** or **Delete**. In Neon, delete the project. Nothing is charged — both are free — and your main Muse dashboard and your Value Store WordPress site are untouched.

## If you get stuck

Tell me exactly which step you are on and what the screen says (for example "Render says Build failed" or "Neon won't show me the connection string"). Do **not** send me your Neon password or connection string in chat.
