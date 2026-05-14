function validateLogin() {
    let isValid = true;
    const username = document.getElementById('username');
    const password = document.getElementById('password');
    const role = document.getElementById('role');
    
    document.querySelectorAll('.error-message').forEach(e => e.classList.remove('show'));
    document.querySelectorAll('input, select').forEach(e => e.classList.remove('error'));
    document.getElementById('loginError').classList.remove('show');

    if (!username.value.trim()) {
        username.classList.add('error');
        document.getElementById('usernameError').classList.add('show');
        isValid = false;
    }

    if (!password.value.trim()) {
        password.classList.add('error');
        document.getElementById('passwordError').classList.add('show');
        isValid = false;
    }

    if (!role.value) {
        role.classList.add('error');
        document.getElementById('roleError').classList.add('show');
        isValid = false;
    }

    return isValid;
}

document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    if (!validateLogin()) return;

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;

    try {
        let result;

        if (role === 'admin') {
            const { data, error } = await supabase
                .from('admin_users')
                .select('*')
                .eq('username', username)
                .eq('password', password)
                .single();
            
            if (error || !data) {
                throw new Error('Invalid credentials');
            }
            
            result = { status: 'success', username: data.username, fullname: data.fullname, role: 'admin' };
        } else {
            const { data, error } = await supabase
                .from('employee_users')
                .select('*')
                .eq('username', username)
                .single();
            
            if (error || !data) {
                throw new Error('Invalid credentials');
            }
            
            if (data.password !== password) {
                throw new Error('Invalid credentials');
            }
            
            if (data.active !== true) {
                throw new Error('Account is deactivated. Please contact admin.');
            }
            
            result = { status: 'success', username: data.username, fullname: data.fullname, role: 'employee' };
        }

        localStorage.setItem("currentUser", JSON.stringify(result));

        if (result.role === "admin") {
            window.location.href = "admin.html";
        } else {
            window.location.href = "employee.html";
        }

    } catch (error) {
        const errorMsg = error.message === 'Invalid credentials' || error.message === 'Account is deactivated. Please contact admin.' 
            ? error.message 
            : 'Invalid credentials. Please try again.';
        document.getElementById("loginError").textContent = errorMsg;
        document.getElementById("loginError").classList.add("show");
    }
});

document.getElementById('username').addEventListener('input', function() {
    this.classList.remove('error');
    document.getElementById('usernameError').classList.remove('show');
    document.getElementById('loginError').classList.remove('show');
});

document.getElementById('password').addEventListener('input', function() {
    this.classList.remove('error');
    document.getElementById('passwordError').classList.remove('show');
    document.getElementById('loginError').classList.remove('show');
});

document.getElementById('role').addEventListener('change', function() {
    this.classList.remove('error');
    document.getElementById('roleError').classList.remove('show');
    document.getElementById('loginError').classList.remove('show');
});