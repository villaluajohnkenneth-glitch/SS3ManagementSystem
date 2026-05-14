// Supabase Client Configuration
// Replace with your actual Supabase credentials
const supabaseUrl = 'YOUR_SUPABASE_URL';
const supabaseKey = 'YOUR_SUPABASE_ANON_KEY';

const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// ============================================
// Authentication Functions
// ============================================

// Login for admin
async function adminLogin(username, password) {
    const { data, error } = await supabase
        .from('admin_users')
        .select('*')
        .eq('username', username)
        .eq('password', password)
        .single();
    
    if (error || !data) throw new Error('Invalid credentials');
    return { status: 'success', username: data.username, fullname: data.fullname, role: 'admin' };
}

// Login for employee
async function employeeLogin(username, password) {
    const { data, error } = await supabase
        .from('employee_users')
        .select('*')
        .eq('username', username)
        .eq('password', password)
        .eq('active', true)
        .single();
    
    if (error || !data) throw new Error('Invalid credentials');
    return { status: 'success', username: data.username, fullname: data.fullname, role: 'employee' };
}

// ============================================
// Products / Inventory Functions
// ============================================

// Get all products
async function getProducts() {
    const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('id', { ascending: true });
    
    if (error) throw error;
    return data;
}

// Add new product
async function addProduct(product) {
    const { data, error } = await supabase
        .from('products')
        .insert([product])
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// Update product
async function updateProduct(id, updates) {
    const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// Delete product
async function deleteProduct(id) {
    const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id);
    
    if (error) throw error;
}

// Find product by unique key
async function findProductByUniqueKey(uniqueKey) {
    const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('unique_key', uniqueKey)
        .single();
    
    if (error) return null;
    return data;
}

// ============================================
// New Products (Added / Quantity Added) Functions
// ============================================

// Get all new products records
async function getNewProducts() {
    const { data, error } = await supabase
        .from('new_products')
        .select('*')
        .order('date', { ascending: false });
    
    if (error) throw error;
    return data;
}

// Add new product record
async function addNewProduct(record) {
    const { data, error } = await supabase
        .from('new_products')
        .insert([record])
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// ============================================
// Sales Sold Functions
// ============================================

// Get all sales sold
async function getSalesSold() {
    const { data, error } = await supabase
        .from('sales_sold')
        .select('*')
        .order('date', { ascending: false });
    
    if (error) throw error;
    return data;
}

// Add sales sold record
async function addSalesSold(record) {
    const { data, error } = await supabase
        .from('sales_sold')
        .insert([record])
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// ============================================
// Sales Edited Functions
// ============================================

// Get all sales edited
async function getSalesEdited() {
    const { data, error } = await supabase
        .from('sales_edited')
        .select('*')
        .order('date', { ascending: false });
    
    if (error) throw error;
    return data;
}

// Add sales edited record
async function addSalesEdited(record) {
    const { data, error } = await supabase
        .from('sales_edited')
        .insert([record])
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// ============================================
// Employee Functions
// ============================================

// Get all employees
async function getEmployees() {
    const { data, error } = await supabase
        .from('employee_users')
        .select('*')
        .order('id', { ascending: true });
    
    if (error) throw error;
    return data;
}

// Add new employee
async function addEmployee(employee) {
    const { data, error } = await supabase
        .from('employee_users')
        .insert([employee])
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// Toggle employee status
async function toggleEmployeeStatus(id, active) {
    const { data, error } = await supabase
        .from('employee_users')
        .update({ active: active })
        .eq('id', id)
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// Delete employee
async function deleteEmployee(id) {
    const { error } = await supabase
        .from('employee_users')
        .delete()
        .eq('id', id);
    
    if (error) throw error;
}

// ============================================
// Revenue Functions
// ============================================

// Get revenue statistics
async function getRevenueStats() {
    const { data, error } = await supabase
        .from('sales_sold')
        .select('*');
    
    if (error) throw error;
    return data;
}

// ============================================
// Combined Login Function
// ============================================

async function login(username, password, role) {
    try {
        let result;
        if (role === 'admin') {
            result = await adminLogin(username, password);
        } else {
            result = await employeeLogin(username, password);
        }
        localStorage.setItem('currentUser', JSON.stringify(result));
        return result;
    } catch (error) {
        console.error('Login error:', error);
        return { status: 'error', message: 'Invalid credentials or account is deactivated' };
    }
}
