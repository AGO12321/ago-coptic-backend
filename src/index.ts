import dns from 'dns';
import app from './app';

dns.setDefaultResultOrder('ipv4first');

const PORT = process.env.PORT || 3000;

app.listen(PORT as number, '0.0.0.0', () => {
  console.log(`🚀 AGO Coptic Backend Server running on http://0.0.0.0:${PORT}`);
  console.log(`📚 Swagger Documentation available at http://0.0.0.0:${PORT}/api-docs`);
});
