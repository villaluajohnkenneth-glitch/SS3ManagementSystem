const supabaseUrl = 'https://tbzsxqnbjxvljcyvydjp.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRienN4cW5ianh2bGpjeXZ5ZGpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0NDg1NjYsImV4cCI6MjA5MTAyNDU2Nn0.MVzQKBvPaS10ET_jmLrqG3-X9xR4vc-whpvteSf_z7g';

var supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
console.log('Supabase connected');

// Test connection
supabase.from('products').select('product_id').limit(1).then(({ data, error }) => {
    if (error) {
        console.error('Products table error:', error);
    } else {
        console.log('Products table OK:', data);
    }
});