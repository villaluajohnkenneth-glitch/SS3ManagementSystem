let products = [];
let salesSold = [];
let expiredProducts = [];

let currentUser = null;
let cart = [];
let currentEmpInventoryCategory = 'all';
let currentEmpInventorySubCategory = null;
let sidebarCollapsed = false;
let pendingAction = null;

async function loadData() {
    const { data: productsData } = await supabase.from('products').select('*').order('product_id', { ascending: true });
    products = (productsData || []).filter(p => p.archived !== true);
    
    const { data: soldData } = await supabase.from('sales_sold').select('*').order('sales_id', { ascending: false });
    salesSold = soldData || [];
    
    const { data: expiredData } = await supabase.from('expired_products').select('*').order('expired_id', { ascending: true });
    expiredProducts = expiredData || [];
}

function init() {
    currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser || currentUser.role !== 'employee') {
        window.location.href = 'login.html';
        return;
    }

    loadData().then(() => {
        document.getElementById('employeeName').textContent = currentUser.fullname;
        renderEmpInventoryTable();
        populateProductSelect();
        updateEmpDashboardStats();
        moveExpiredProducts();
    });
}

function filterEmpBySubCategory(subCategory) {
    currentEmpInventorySubCategory = subCategory;
    
    document.querySelectorAll('#employee-inventory .subcategory-filter-btn').forEach(btn => btn.classList.remove('active'));
    const btn = document.querySelector(`#employee-inventory .subcategory-filter-btn[onclick*="${subCategory.replace(/'/g, "\\'")}"]`);
    if (btn) btn.classList.add('active');
    
    renderEmpInventoryTable();
}

function filterEmpByCategory(category) {
    currentEmpInventoryCategory = category;
    currentEmpInventorySubCategory = null;
    renderEmpSubcategoryTabs(category);
    renderEmpInventoryTable();
}

function renderEmpSubcategoryTabs(category) {
    const container = document.getElementById('empSubcategoryFilterTabs');
    const subcats = {
        'food': ['All', 'Canned Food', 'Snacks', 'Candy', 'Noodles', 'Bread'],
        'beverages': ['All', 'Juice', 'Soft Drinks', 'Energy Drinks', 'Water', 'Powdered Beverages'],
        'school supplies': ['All', 'Writing Materials', 'Paper Products', 'Filing & Organization', 'Math & Geometry', 'Cutting & Adhesives', 'School Essentials'],
        'household': ['All', 'Cleaning Supplies', 'Cleaning Tools', 'Waste Management', 'Laundry', 'Kitchen Household Items', 'Home Essentials']
    };
    
    if (category === 'all') {
        container.innerHTML = '';
        return;
    }
    
    const subs = subcats[category] || [];
    container.innerHTML = subs.map(sub => {
        const isAll = sub === 'All';
        const onclick = isAll ? `filterEmpByCategory('${category}')` : `filterEmpBySubCategory('${sub}')`;
        const activeClass = isAll ? 'active' : '';
        return `<button class="subcategory-filter-btn ${activeClass}" onclick="${onclick}">${sub}</button>`;
    }).join('');
}

function showEmpInventoryPage(category = 'all') {
    event.stopPropagation();
    
    currentEmpInventoryCategory = category;
    currentEmpInventorySubCategory = null;
    
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('employee-inventory').classList.add('active');
    
    document.querySelectorAll('.menu-link').forEach(l => l.classList.remove('active'));
    const invLink = document.querySelector('.menu-link[onclick*="inventory"]');
    if (invLink) invLink.classList.add('active');
    
    document.querySelectorAll('#empInventorySubmenu .submenu-item').forEach(item => item.classList.remove('submenu-active'));
    
    const idMap = {
        'all': 'emp-inv-all',
        'food': 'emp-inv-food',
        'beverages': 'emp-inv-beverages',
        'school supplies': 'emp-inv-school',
        'household': 'emp-inv-household'
    };
    const activeItem = document.getElementById(idMap[category]);
    if (activeItem) activeItem.classList.add('submenu-active');
    
    document.getElementById('empInventorySubmenu').style.display = 'block';
    const arrow = document.querySelector('.menu-link[onclick*="inventory"] .arrow');
    if (arrow) arrow.classList.add('rotate');
    
    renderEmpSubcategoryTabs(category);
    renderEmpInventoryTable();
    document.getElementById('employeePageTitle').textContent = 'Inventory';
}

function openLogoutModal() {
    document.getElementById('logoutModal').classList.add('show');
}

function closeLogoutModal() {
    document.getElementById('logoutModal').classList.remove('show');
}

function confirmLogout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

function toggleAvatarMenu() {
    const menu = document.getElementById('avatarMenu');
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}

document.addEventListener('click', function (e) {
    const avatar = document.querySelector('.avatar-container');
    const menu = document.getElementById('avatarMenu');

    if (avatar && !avatar.contains(e.target)) {
        menu.style.display = 'none';
    }
});

function showEmpInlineError(fieldId, message) {
    const errorEl = document.getElementById(fieldId + 'Error');
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }
}

function clearEmpInlineError(fieldId) {
    const errorEl = document.getElementById(fieldId + 'Error');
    if (errorEl) {
        errorEl.style.display = 'none';
    }
}

function clearAllEmpProductErrors() {
    clearEmpInlineError('empProductName');
    clearEmpInlineError('empProductQty');
}

function showConfirmModal(title, message, callback) {
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    pendingAction = callback;
    document.getElementById('confirmModal').classList.add('show');
}

function closeConfirmModal() {
    document.getElementById('confirmModal').classList.remove('show');
    pendingAction = null;
}

function executeConfirmAction() {
    if (pendingAction) {
        pendingAction();
    }
    closeConfirmModal();
}

function showSuccessModal(message) {
    document.getElementById('successModalMessage').textContent = message;
    document.getElementById('successModal').classList.add('show');
}

function closeSuccessModal() {
    document.getElementById('successModal').classList.remove('show');
}

function validateEmpQuantity(input) {
    const value = parseInt(input.value);
    if (input.value && (isNaN(value) || value < 1 || !Number.isInteger(value))) {
        input.value = '';
        showEmpInlineError('empProductQty', 'Must be a positive whole number');
    } else {
        clearEmpInlineError('empProductQty');
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('employeeSidebar');
    const mainContent = document.getElementById('mainContent');
    const toggle = document.getElementById('sidebarToggle');
    
    sidebarCollapsed = !sidebarCollapsed;
    sidebar.classList.toggle('collapsed');
    mainContent.classList.toggle('collapsed');
    toggle.classList.toggle('collapsed');
    
    if (sidebarCollapsed) {
        toggle.innerHTML = '&#9776;';
    } else {
        toggle.innerHTML = '&#9776;';
    }
}

function toggleMenuDropdown(dropdownId, element) {
    event.stopPropagation();
    
    const allSubmenus = document.querySelectorAll('.submenu');
    const allArrows = document.querySelectorAll('.arrow');
    
    allSubmenus.forEach(submenu => {
        if (submenu.id !== dropdownId) {
            submenu.style.display = 'none';
        }
    });
    allArrows.forEach(arrow => {
        if (!element.querySelector('.arrow') || element.querySelector('.arrow') !== arrow) {
            arrow.classList.remove('rotate');
        }
    });
    
    const submenu = document.getElementById(dropdownId);
    const arrow = element.querySelector('.arrow');
    if (submenu) {
        if (submenu.style.display === 'block') {
            submenu.style.display = 'none';
            if (arrow) arrow.classList.remove('rotate');
        } else {
            submenu.style.display = 'block';
            if (arrow) arrow.classList.add('rotate');
            
            if (dropdownId === 'empInventorySubmenu') {
                showEmpInventoryPage('all');
            }
        }
    }
    return false;
}

function closeAllDropdowns() {
    document.querySelectorAll('.submenu').forEach(submenu => {
        submenu.style.display = 'none';
    });
    document.querySelectorAll('.arrow').forEach(arrow => {
        arrow.classList.remove('rotate');
    });
}

document.querySelectorAll('.menu-link').forEach(link => {
    link.addEventListener('click', function(e) {
        const page = this.getAttribute('data-page');
        const onclick = this.getAttribute('onclick');
        
        if (onclick && onclick.includes('toggleMenuDropdown')) {
            return;
        }
        
        if (page) {
            showPage(page, this);
        }
    });
});

document.addEventListener('click', function(e) {
    if (!e.target.closest('.menu-item.dropdown') && !e.target.closest('.submenu')) {
        closeAllDropdowns();
    }
});

function showPage(pageId, linkElement) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');

    document.querySelectorAll('.menu-link').forEach(l => l.classList.remove('active'));
    if (linkElement) {
        linkElement.classList.add('active');
    }

    const titles = {
        'employee-dashboard': 'Dashboard',
        'employee-processing': 'Processing',
        'employee-inventory': 'Inventory'
    };

    document.getElementById('employeePageTitle').textContent = titles[pageId] || 'Employee';
}

function populateProductSelect() {
    const datalist = document.getElementById('productSuggestions');
    datalist.innerHTML = products
        .filter(p => p.quantity > 0)
        .map(p => `<option value="${p.barcode || p.name}">${p.name} - ₱${parseFloat(p.price).toFixed(2)} (Stock: ${p.quantity})</option>`)
        .join('');
}

function searchProductByName() {
    const input = document.getElementById('empProductName').value.trim();
    const product = products.find(p => 
        p.name.toLowerCase() === input.toLowerCase() || 
        (p.barcode && p.barcode === input)
    );
    
    if (product) {
        document.getElementById('empProductId').value = product.product_id;
        document.getElementById('empProductPrice').value = parseFloat(product.price).toFixed(2);
        document.getElementById('empProductCategory').value = product.category;
        document.getElementById('empProductStock').value = product.quantity;
    } else {
        document.getElementById('empProductId').value = '';
        document.getElementById('empProductPrice').value = '';
        document.getElementById('empProductCategory').value = '';
        document.getElementById('empProductStock').value = '';
    }
}

function addToCart() {
    clearAllEmpProductErrors();
    let hasErrors = false;

    const productId = parseInt(document.getElementById('empProductId').value);
    const quantity = parseInt(document.getElementById('empProductQty').value);
    const qtyError = document.getElementById('empProductQtyError').style.display === 'block';

    if (qtyError) {
        return;
    }
    
    if (!productId) {
        showEmpInlineError('empProductName', 'Please select a valid product');
        hasErrors = true;
    }

    if (!document.getElementById('empProductQty').value) {
        showEmpInlineError('empProductQty', 'Quantity is required');
        hasErrors = true;
    } else if (isNaN(quantity) || quantity < 1) {
        showEmpInlineError('empProductQty', 'Must be at least 1');
        hasErrors = true;
    }

    if (hasErrors) return;

    const product = products.find(p => p.product_id === productId);
    if (!product) {
        showEmpInlineError('empProductName', 'Product not found');
        return;
    }

    if (quantity > product.quantity) {
        showEmpInlineError('empProductQty', 'Insufficient stock available');
        return;
    }

    const existingItem = cart.find(item => item.productId === productId);
    if (existingItem) {
        if (existingItem.quantity + quantity > product.quantity) {
            showEmpInlineError('empProductQty', 'Total exceeds available stock');
            return;
        }
        existingItem.quantity += quantity;
    } else {
        cart.push({
            productId: productId,
            name: product.name,
            category: product.category,
            price: product.price,
            quantity: quantity
        });
    }

    renderCart();
    document.getElementById('empProductName').value = '';
    document.getElementById('empProductId').value = '';
    document.getElementById('empProductPrice').value = '';
    document.getElementById('empProductCategory').value = '';
    document.getElementById('empProductStock').value = '';
    document.getElementById('empProductQty').value = 1;
    
    showSuccessModal('Product added to cart successfully!');
}

function renderCart() {
    const container = document.getElementById('cartItemsContainer');
    container.innerHTML = cart.map((item, index) => `
        <div class="cart-item">
            <span>${item.name}</span>
            <span>${item.category}</span>
            <span>₱${item.price.toFixed(2)}</span>
            <span>${item.quantity}</span>
            <span>₱${(item.price * item.quantity).toFixed(2)}</span>
            <button class="delete-btn" onclick="removeFromCart(${index})">X</button>
        </div>
    `).join('');

    const grandTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    document.getElementById('grandTotal').textContent = grandTotal.toFixed(2);
    
    document.getElementById('cashAmount').value = '';
    document.getElementById('changeAmount').textContent = '0.00';
    document.getElementById('cashAmountError').style.display = 'none';
}

function removeFromCart(index) {
    cart.splice(index, 1);
    renderCart();
}

function calculateChange() {
    const grandTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const cashAmount = parseFloat(document.getElementById('cashAmount').value);
    const errorEl = document.getElementById('cashAmountError');
    
    if (!cashAmount || cashAmount < grandTotal) {
        errorEl.style.display = 'block';
        document.getElementById('changeAmount').textContent = '0.00';
    } else {
        errorEl.style.display = 'none';
        const change = cashAmount - grandTotal;
        document.getElementById('changeAmount').textContent = change.toFixed(2);
    }
}

function clearCart() {
    if (cart.length === 0) {
        return;
    }
    
    showConfirmModal('Clear Cart', 'Are you sure you want to clear the cart?', function() {
        cart = [];
        renderCart();
        showSuccessModal('Cart cleared successfully!');
    });
}

function sellProducts() {
    if (cart.length === 0) {
        return;
    }
    
    const grandTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const cashAmount = parseFloat(document.getElementById('cashAmount').value);
    
    document.getElementById('cashAmountError').style.display = 'none';
    
    if (!cashAmount || cashAmount < grandTotal) {
        document.getElementById('cashAmountError').style.display = 'block';
        return;
    }
    
    showConfirmModal('Sell Products', 'Are you sure you want to sell these products?', async function() {
        try {
            for (const item of cart) {
                const product = products.find(p => p.product_id === item.productId);
                if (product) {
                    const total = parseFloat(product.price) * item.quantity;
                    
                    const { error: updateError } = await supabase
                        .from('products')
                        .update({ quantity: product.quantity - item.quantity })
                        .eq('product_id', item.productId);

                    if (updateError) {
                        throw new Error('Error updating product: ' + updateError.message);
                    }

                    const { error: insertError } = await supabase.from('sales_sold').insert({
                        product_name: product.name,
                        category: product.category,
                        quantity: item.quantity,
                        price: product.price,
                        total: total,
                        sold_by: currentUser.fullname
                    });

                    if (insertError) {
                        throw new Error('Error recording sale: ' + insertError.message);
                    }
                }
            }

            await loadData();
            cart = [];
            renderCart();
            renderEmpInventoryTable();
            populateProductSelect();

            showSuccessModal('Products sold successfully!');
        } catch (error) {
            showSuccessModal(error.message || 'Error selling products');
        }
    });
}

function renderEmpInventoryTable() {
    const tbody = document.getElementById('empInventoryTableBody');
    const tfoot = document.getElementById('empInventoryTableFoot');
    const searchTerm = document.getElementById('empInventorySearch')?.value.toLowerCase() || '';
    const sortOption = document.getElementById('empInventorySort')?.value || '';
    const statusFilter = document.getElementById('empInventoryStatusFilter')?.value || '';
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sevenDaysFromNow = new Date(today);
    sevenDaysFromNow.setDate(today.getDate() + 7);
    
    let filtered = products.filter(p => {
        if (p.expiry_date) {
            const expiry = new Date(p.expiry_date);
            expiry.setHours(0, 0, 0, 0);
            if (expiry <= sevenDaysFromNow) return false;
        }
        const catLower = p.category.toLowerCase();
        let matchesCategory = currentEmpInventoryCategory === 'all' || catLower.startsWith(currentEmpInventoryCategory.toLowerCase());
        let matchesSubCategory = !currentEmpInventorySubCategory || catLower.includes(currentEmpInventorySubCategory.toLowerCase());
        const matchesSearch = p.name.toLowerCase().includes(searchTerm) || (p.barcode && p.barcode.toLowerCase().includes(searchTerm));
        
        let matchesStatus = true;
        if (statusFilter === 'in-stock') matchesStatus = p.quantity >= 10;
        else if (statusFilter === 'low-stock') matchesStatus = p.quantity > 0 && p.quantity < 10;
        else if (statusFilter === 'no-stock') matchesStatus = p.quantity === 0;
        
        return matchesCategory && matchesSubCategory && matchesSearch && matchesStatus;
    });
    
    if (sortOption) {
        filtered.sort((a, b) => {
            switch(sortOption) {
                case 'name':
                    return a.name.localeCompare(b.name);
                case 'price-asc':
                    return a.price - b.price;
                case 'price-desc':
                    return b.price - a.price;
                case 'quantity-asc':
                    return a.quantity - b.quantity;
                case 'quantity-desc':
                    return b.quantity - a.quantity;
                case 'expiry-asc':
                    if (!a.expiry_date) return 1;
                    if (!b.expiry_date) return -1;
                    return new Date(a.expiry_date) - new Date(b.expiry_date);
                case 'expiry-desc':
                    if (!a.expiry_date) return 1;
                    if (!b.expiry_date) return -1;
                    return new Date(b.expiry_date) - new Date(a.expiry_date);
                default:
                    return 0;
            }
        });
    }
    
    tbody.innerHTML = filtered.map(p => `
        <tr>
            <td>${p.barcode || '-'}</td>
            <td>${p.name}</td>
            <td>${p.category}</td>
            <td>₱${parseFloat(p.price).toFixed(2)}</td>
            <td>${p.quantity}</td>
            <td>${p.expiry_date || '-'}</td>
            <td>${p.quantity >= 10 ? '<span style="color: green;">In Stock</span>' : p.quantity > 0 ? '<span style="color: orange;">Low Stock</span>' : '<span style="color: red;">No Stock</span>'}</td>
        </tr>
    `).join('');

    const totalPrice = filtered.reduce((sum, p) => sum + parseFloat(p.price), 0);
    const totalQuantity = filtered.reduce((sum, p) => sum + p.quantity, 0);

    tfoot.innerHTML = `
        <tr>
            <td colspan="3" style="text-align: right;"><strong>Total:</strong></td>
            <td><strong>₱${totalPrice.toFixed(2)}</strong></td>
            <td><strong>${totalQuantity}</strong></td>
            <td></td>
            <td></td>
        </tr>
    `;
}

function filterEmpInventorySearch() {
    renderEmpInventoryTable();
}

function updateEmpDashboardStats() {
    const totalProducts = products.length;
    const lowStock = products.filter(p => p.quantity > 0 && p.quantity <= 10).length;
    const outOfStock = products.filter(p => p.quantity === 0).length;
    
    document.getElementById('empTotalProducts').textContent = totalProducts;
    document.getElementById('empLowStock').textContent = lowStock;
    document.getElementById('empOutOfStock').textContent = outOfStock;
}

async function moveExpiredProducts() {
    const today = new Date();
    const sevenDaysFromNow = new Date(today);
    sevenDaysFromNow.setDate(today.getDate() + 7);
    
    const expiringSoon = products.filter(p => {
        if (!p.expiry_date) return false;
        const expiry = new Date(p.expiry_date);
        return expiry <= sevenDaysFromNow;
    });
    
    if (expiringSoon.length > 0) {
        for (const product of expiringSoon) {
            const alreadyMoved = expiredProducts.some(ep => 
                ep.product_name === product.name && 
                ep.expiry_date === product.expiry_date &&
                ep.status === 'Handling Product'
            );
            
            if (!alreadyMoved) {
                await supabase.from('expired_products').insert({
                    product_name: product.name,
                    category: product.category,
                    quantity: product.quantity,
                    price: product.price,
                    expiry_date: product.expiry_date,
                    status: 'Handling Product',
                    moved_by: currentUser.fullname
                });
            }
        }
        
        await loadData();
        renderEmpExpiredTable();
        
        const expiredCount = expiredProducts.filter(ep => ep.status === 'Handling Product').length;
        if (expiredCount > 0) {
            document.getElementById('expiredPopupMessage').textContent = 
                `There are ${expiredCount} product(s) expires within 7 days!`;
            document.getElementById('expiredPopupModal').classList.add('show');
        }
    }
}

function renderEmpExpiredTable() {
    const tbody = document.getElementById('empExpiredTableBody');
    const searchTerm = document.getElementById('empExpiredSearch')?.value.toLowerCase() || '';
    const sortOption = document.getElementById('empExpiredSort')?.value || '';
    const statusFilter = document.getElementById('empExpiredStatusFilter')?.value || 'all';
    
    let allExpired = [...expiredProducts];
    
    // Filter by status and category
    if (statusFilter.startsWith('handling')) {
        allExpired = allExpired.filter(ep => ep.status === 'Handling Product');
    } else if (statusFilter.startsWith('handled')) {
        allExpired = allExpired.filter(ep => ep.status === 'Handled Product');
    }
    
    if (statusFilter.includes('_')) {
        const category = statusFilter.split('_')[1];
        allExpired = allExpired.filter(ep => 
            ep.category && ep.category.toLowerCase().startsWith(category.toLowerCase())
        );
    }
    
    // Filter by search
    if (searchTerm) {
        allExpired = allExpired.filter(ep => 
            ep.product_name.toLowerCase().includes(searchTerm)
        );
    }
    
    // Sort
    switch(sortOption) {
        case 'status-pending':
            allExpired.sort((a, b) => {
                if (a.status === 'Handling Product' && b.status !== 'Handling Product') return -1;
                if (a.status !== 'Handling Product' && b.status === 'Handling Product') return 1;
                return 0;
            });
            break;
        case 'status-handled':
            allExpired.sort((a, b) => {
                if (a.status === 'Handled Product' && b.status !== 'Handled Product') return -1;
                if (a.status !== 'Handled Product' && b.status === 'Handled Product') return 1;
                return 0;
            });
            break;
        case 'quantity-asc':
            allExpired.sort((a, b) => a.quantity - b.quantity);
            break;
        case 'quantity-desc':
            allExpired.sort((a, b) => b.quantity - a.quantity);
            break;
        case 'expiry-asc':
            allExpired.sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
            break;
        case 'expiry-desc':
            allExpired.sort((a, b) => new Date(b.expiry_date) - new Date(a.expiry_date));
            break;
        case 'name-asc':
            allExpired.sort((a, b) => a.product_name.localeCompare(b.product_name));
            break;
        case 'name-desc':
            allExpired.sort((a, b) => b.product_name.localeCompare(a.product_name));
            break;
        default:
            allExpired.sort((a, b) => {
                if (a.status === 'Handling Product' && b.status !== 'Handling Product') return -1;
                if (a.status !== 'Handling Product' && b.status === 'Handling Product') return 1;
                return new Date(a.expiry_date) - new Date(b.expiry_date);
            });
    }
    
    const handlingProducts = allExpired.filter(ep => ep.status === 'Handling Product');
    const handledProducts = allExpired.filter(ep => ep.status === 'Handled Product');
    
    let html = '';
    
    // Show handling products first (red)
    html += handlingProducts.map(ep => `
        <tr>
            <td>${ep.product_name}</td>
            <td>${ep.category || '-'}</td>
            <td>${ep.quantity}</td>
            <td>₱${parseFloat(ep.price || 0).toFixed(2)}</td>
            <td>${ep.expiry_date || '-'}</td>
            <td><span style="color: red; font-weight: bold;">${ep.status}</span></td>
            <td><button class="btn" style="padding: 8px 16px; background: #28a745;" onclick="confirmExpiredProduct(${ep.expired_id})">Confirm</button></td>
        </tr>
    `).join('');
    
    // Show handled products below (green)
    html += handledProducts.map(ep => `
        <tr style="background: #e8f5e9;">
            <td>${ep.product_name}</td>
            <td>${ep.category || '-'}</td>
            <td>${ep.quantity}</td>
            <td>₱${parseFloat(ep.price || 0).toFixed(2)}</td>
            <td>${ep.expiry_date || '-'}</td>
            <td><span style="color: green; font-weight: bold;">${ep.status}</span></td>
            <td><button class="btn" disabled style="padding: 8px 16px; background: #ccc; cursor: not-allowed;">Done</button></td>
        </tr>
    `).join('');
    
    if (handlingProducts.length === 0 && handledProducts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #666;">No expired products found.</td></tr>';
        return;
    }
    
    tbody.innerHTML = html;
}

async function confirmExpiredProduct(id) {
    showConfirmModal('Confirm Product', 'Mark this product as handled?', async function() {
        const { error } = await supabase
            .from('expired_products')
            .update({ status: 'Handled Product' })
            .eq('expired_id', id);
        
        if (error) {
            showSuccessModal('Error updating product: ' + error.message);
            return;
        }
        
        await loadData();
        renderEmpExpiredTable();
        showSuccessModal('Product marked as handled!');
    });
}

function closeExpiredPopupModal() {
    document.getElementById('expiredPopupModal').classList.remove('show');
}

function showExpiredProductsPage() {
    closeExpiredPopupModal();
    showPage('employee-expired', document.querySelector('[data-page="employee-expired"] .menu-link'));
    renderEmpExpiredTable();
}

init();