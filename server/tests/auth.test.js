const mongoose = require('mongoose');
const { app, request, createUser } = require('./helpers');

describe('Auth API', () => {
  const valid = { name: 'Asmi', email: 'Asmi@Example.com', password: 'secret123' };

  it('registers a user, returns a token and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('asmi@example.com'); // stored in lower case
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('stores the password as a bcrypt hash in the database', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const raw = await mongoose.connection.db.collection('users').findOne({ email: 'asmi@example.com' });

    expect(raw.password).not.toBe(valid.password);
    expect(raw.password).toMatch(/^\$2[aby]\$10\$/);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'asmi@example.com' });

    expect(res.status).toBe(409);
  });

  it('returns 400 with one message per invalid field', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nope', password: 'short' });

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('logs in with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('gives the same 401 message for a wrong password and an unknown email', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: 'wrong1234' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'x@y.com', password: 'wrong1234' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it('GET /me returns the user with a valid token and 401 without one', async () => {
    const { auth } = await createUser({ email: 'me@example.com' });

    const ok = await auth(request(app).get('/api/auth/me'));
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.email).toBe('me@example.com');

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt')).status).toBe(
      401
    );
  });
});
