const subcategories = {
    'food': ['Canned Food', 'Snacks', 'Candy', 'Noodles', 'Bread'],
    'beverages': ['Juice', 'Soft Drinks', 'Energy Drinks', 'Water', 'Powdered Beverages'],
    'school supplies': ['Writing Materials', 'Paper Products', 'Filing & Organization', 'Math & Geometry', 'Cutting & Adhesives', 'School Essentials'],
    'household': ['Cleaning Supplies', 'Cleaning Tools', 'Waste Management', 'Laundry', 'Kitchen Household Items', 'Home Essentials']
};

let products = [];
let archivedProducts = [];
let archivedEmployees = [];
let employees = [];
let salesAdded = [];
let salesSold = [];
let salesEdited = [];
let expiredProducts = [];

let currentUser = null;
let currentInventoryCategory = 'all';
let currentInventorySubCategory = null;
let sidebarCollapsed = false;
let pendingAction = null;
let revenueChart = null;

async function loadData() {
    console.log('Loading data from Supabase...');
    
    try {
        const { data: productsData, error: productsError } = await supabase.from('products').select('*').order('product_id', { ascending: true });
        if (productsError) console.error('Products error:', productsError);
        products = (productsData || []).filter(p => p.archived !== true);
        archivedProducts = (productsData || []).filter(p => p.archived === true);
        
        const { data: employeesData, error: employeesError } = await supabase.from('employee_users').select('*').order('employee_id', { ascending: true });
        if (employeesError) console.error('Employees error:', employeesError);
        employees = (employeesData || []).filter(e => e.archived !== true);
        archivedEmployees = (employeesData || []).filter(e => e.archived === true);
        
        const { data: addedData, error: addedError } = await supabase.from('new_products').select('*').order('date', { ascending: false });
        if (addedError) console.error('New products error:', addedError);
        salesAdded = addedData || [];
        
        const { data: soldData, error: soldError } = await supabase.from('sales_sold').select('*').order('date', { ascending: false });
        if (soldError) console.error('Sales sold error:', soldError);
        salesSold = soldData || [];
        
        const { data: editedData, error: editedError } = await supabase.from('sales_edited').select('*').order('date', { ascending: false });
        if (editedError) console.error('Sales edited error:', editedError);
        salesEdited = editedData || [];
        
        const { data: expiredData, error: expiredError } = await supabase.from('expired_products').select('*').order('expired_id', { ascending: true });
        if (expiredError) console.error('Expired products error:', expiredError);
        expiredProducts = expiredData || [];
        
        console.log('Data loaded:', { products: products.length, employees: employees.length, salesAdded: salesAdded.length, salesSold: salesSold.length, salesEdited: salesEdited.length, expiredProducts: expiredProducts.length });
    } catch (e) {
        console.error('Error loading data:', e);
    }
}

function init() {
    currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser || currentUser.role !== 'admin') {
        window.location.href = 'login.html';
        return;
    }

    loadData().then(() => {
        document.getElementById('adminName').textContent = currentUser.fullname;
        renderProductsTable();
        renderInventoryTable();
        renderEmployeesList();
        updateRevenue();
        renderSalesAddedTable();
        renderSalesSoldTable();
        renderSalesEditedTable();
        moveExpiredProducts();
        updateAdminDashboard();
        updateDashboardRevenueChart();
    });
}

function toggleSubDropdown(event, element) {
    event.stopPropagation();
    const subDropdown = element.querySelector('.sub-dropdown');
    if (subDropdown) {
        subDropdown.classList.toggle('show');
    }
}

function updateSubcategories() {
    const category = document.getElementById('productCategory').value;
    const subcategorySelect = document.getElementById('productSubCategory');
    
    subcategorySelect.innerHTML = '<option value="">Select Sub-Category</option>';
    
    if (category && subcategories[category]) {
        subcategories[category].forEach(sub => {
            const option = document.createElement('option');
            option.value = sub;
            option.textContent = sub;
            subcategorySelect.appendChild(option);
        });
    }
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

function toggleSidebar() {
    const sidebar = document.getElementById('adminSidebar');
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

function showPage(pageId, linkElement) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const page = document.getElementById(pageId);
    if (page) page.classList.add('active');

    document.querySelectorAll('.menu-link').forEach(l => l.classList.remove('active'));
    if (linkElement) {
        linkElement.classList.add('active');
    }

    const titles = {
        'admin-dashboard': 'Dashboard',
        'admin-manage-products': 'Manage Products',
        'admin-inventory': 'Inventory',
        'admin-revenue': 'Revenue',
        'admin-employees': 'Employees',
        'admin-sales-added': 'Products Added',
        'admin-sales-sold': 'Products Sold',
        'admin-sales-edited': 'Products Updated',
        'admin-expired': 'Expired Products',
        'admin-archive': 'Archive'
    };

    const titleEl = document.getElementById('adminPageTitle');
    if (titleEl) {
        titleEl.textContent = titles[pageId] || 'Dashboard';
    }
    
    if (pageId === 'admin-archive') {
        renderArchiveTable();
    }

    if (pageId === 'admin-revenue') {
        updateRevenueChart(
            parseFloat(document.getElementById('revenueToday').textContent.replace('₱', '').replace(',', '')) || 0,
            parseFloat(document.getElementById('revenueWeek').textContent.replace('₱', '').replace(',', '')) || 0,
            parseFloat(document.getElementById('revenueMonth').textContent.replace('₱', '').replace(',', '')) || 0,
            parseFloat(document.getElementById('revenueYear').textContent.replace('₱', '').replace(',', '')) || 0,
            parseFloat(document.getElementById('revenueAll').textContent.replace('₱', '').replace(',', '')) || 0
        );
    }
}

function toggleMenuDropdown(dropdownId, element) {
    const allSubmenus = document.querySelectorAll('.submenu');
    const allArrows = document.querySelectorAll('.arrow');
    
    allSubmenus.forEach(submenu => {
        if (submenu.id !== dropdownId) {
            submenu.style.display = 'none';
        }
    });
    
    allArrows.forEach(arrow => {
        arrow.classList.remove('rotate');
    });
    
    const submenu = document.getElementById(dropdownId);
    const arrow = element.querySelector('.arrow');
    if (submenu) {
        if (submenu.style.display === 'block') {
            submenu.style.display = 'none';
        } else {
            submenu.style.display = 'block';
            if (arrow) arrow.classList.add('rotate');
        }
    }
    return false;
}

function showInventoryPage(category = 'all') {
    currentInventoryCategory = category;
    currentInventorySubCategory = null;
    
    const submenu = document.getElementById('inventorySubmenu');
    if (submenu) submenu.style.display = 'block';
    
    const arrow = document.querySelector('[data-dropdown="inventorySubmenu"] .arrow');
    if (arrow) arrow.classList.add('rotate');
    
    showPage('admin-inventory', document.querySelector('[data-dropdown="inventorySubmenu"] .menu-link'));
    
    document.querySelectorAll('#inventorySubmenu .submenu-item').forEach(item => item.classList.remove('submenu-active'));
    
    const idMap = {
        'all': 'inv-all',
        'food': 'inv-food',
        'beverages': 'inv-beverages',
        'school supplies': 'inv-school',
        'household': 'inv-household'
    };
    const activeItem = document.getElementById(idMap[category]);
    if (activeItem) activeItem.classList.add('submenu-active');
    
    renderSubcategoryTabs(category);
    renderInventoryTable();
}

function showSalesAddedPage() {
    showPage('admin-sales-added', document.querySelector('[data-dropdown="recordSaleSubmenu"] .menu-link'));
}

function showSalesSoldPage() {
    showPage('admin-sales-sold', document.querySelector('[data-dropdown="recordSaleSubmenu"] .menu-link'));
}

function showSalesEditedPage() {
    closeAllDropdowns();
    showPage('admin-sales-edited', document.querySelector('[data-dropdown="recordSaleSubmenu"] .menu-link'));
}

function handleSidebarClick(event) {
    const target = event.target;
    const submenuItem = target.closest('.submenu-item');
    if (submenuItem) {
        event.stopPropagation();
        const onclick = submenuItem.getAttribute('onclick');
        if (onclick) {
            eval(onclick);
        }
        return;
    }
    
    const dropdown = target.closest('.menu-item.dropdown');
    if (dropdown) {
        event.stopPropagation();
        const dropdownId = dropdown.getAttribute('data-dropdown');
        const submenu = document.getElementById(dropdownId);
        const arrow = dropdown.querySelector('.arrow');
        
        const isOpen = submenu && submenu.style.display === 'block';
        
        if (isOpen) {
            if (submenu) submenu.style.display = 'none';
            if (arrow) arrow.classList.remove('rotate');
        } else {
            closeAllDropdowns();
            if (submenu) submenu.style.display = 'block';
            if (arrow) arrow.classList.add('rotate');
            
            if (dropdownId === 'inventorySubmenu') {
                showInventoryPage('all');
            } else if (dropdownId === 'recordSaleSubmenu') {
                navigateToSales('admin-sales-added');
            }
        }
        return;
    }
    
    const menuItem = target.closest('.menu-item[data-page]');
    if (menuItem) {
        event.stopPropagation();
        const page = menuItem.getAttribute('data-page');
        const link = menuItem.querySelector('.menu-link');
        closeAllDropdowns();
        showPage(page, link);
    }
}

function navigateToSales(pageId) {
    const submenu = document.getElementById('recordSaleSubmenu');
    if (submenu) submenu.style.display = 'block';
    
    const arrow = document.querySelector('[data-dropdown="recordSaleSubmenu"] .arrow');
    if (arrow) arrow.classList.add('rotate');
    
    showPage(pageId, document.querySelector('[data-dropdown="recordSaleSubmenu"] .menu-link'));
    
    document.querySelectorAll('#recordSaleSubmenu .submenu-item').forEach(item => item.classList.remove('submenu-active'));
    
    const idMap = {
        'admin-sales-added': 'sale-added',
        'admin-sales-sold': 'sale-sold',
        'admin-sales-edited': 'sale-edited'
    };
    const activeItem = document.getElementById(idMap[pageId]);
    if (activeItem) activeItem.classList.add('submenu-active');
}

function closeAllDropdowns() {
    document.querySelectorAll('.submenu').forEach(submenu => {
        submenu.style.display = 'none';
    });
    document.querySelectorAll('.arrow').forEach(arrow => {
        arrow.classList.remove('rotate');
    });
}

function navigateToPage(pageId, el) {
    closeAllDropdowns();
    showPage(pageId, el);
}

function showInlineError(fieldId, message) {
    const errorEl = document.getElementById(fieldId + 'Error');
    if (errorEl) {
        errorEl.textContent = message || 'This field is required';
        errorEl.style.display = 'block';
    }
}

function clearInlineError(fieldId) {
    const errorEl = document.getElementById(fieldId + 'Error');
    if (errorEl) {
        errorEl.style.display = 'none';
    }
}

function clearAllProductErrors() {
    ['productBarcode', 'productName', 'productCategory', 'productSubCategory', 'productPrice', 'productQuantity'].forEach(clearInlineError);
}

function validateProductName(input) {
    const errorEl = document.getElementById('productNameError');
    const hasNumbers = /\d/.test(input.value);
    if (hasNumbers) {
        input.value = input.value.replace(/\d/g, '');
        errorEl.textContent = 'Product name cannot contain numbers';
        errorEl.style.display = 'block';
    } else {
        errorEl.style.display = 'none';
    }
}

function validatePositiveNumber(input, errorId) {
    const errorEl = document.getElementById(errorId);
    const value = parseFloat(input.value);
    if (input.value && (isNaN(value) || value < 0)) {
        errorEl.textContent = 'Must be a positive number';
        errorEl.style.display = 'block';
    } else {
        errorEl.style.display = 'none';
    }
}

function validatePositiveInteger(input, errorId) {
    const errorEl = document.getElementById(errorId);
    const value = parseInt(input.value);
    if (input.value && (isNaN(value) || value < 0 || !Number.isInteger(value))) {
        errorEl.textContent = 'Must be a positive whole number';
        errorEl.style.display = 'block';
    } else {
        errorEl.style.display = 'none';
    }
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

function confirmAddProduct() {
    clearAllProductErrors();
    let hasErrors = false;

    const barcode = document.getElementById('productBarcode').value.trim();
    const name = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value;
    const subCategory = document.getElementById('productSubCategory').value;
    const price = parseFloat(document.getElementById('productPrice').value);
    const quantity = parseInt(document.getElementById('productQuantity').value);
    const hasNameError = document.getElementById('productNameError').style.display === 'block';
    const hasPriceError = document.getElementById('productPriceError').style.display === 'block';
    const hasQtyError = document.getElementById('productQuantityError').style.display === 'block';

    if (hasNameError || hasPriceError || hasQtyError) {
        return;
    }

    if (barcode && products.some(p => p.barcode === barcode)) {
        showInlineError('productBarcode', 'Product with this barcode already exists');
        hasErrors = true;
    }
    if (!name) {
        showInlineError('productName', 'Product name is required');
        hasErrors = true;
    }
    if (!category) {
        showInlineError('productCategory', 'Please select a category');
        hasErrors = true;
    }
    if (!subCategory) {
        showInlineError('productSubCategory', 'Please select a sub-category');
        hasErrors = true;
    }
    if (!document.getElementById('productPrice').value) {
        showInlineError('productPrice', 'Price is required');
        hasErrors = true;
    } else if (isNaN(price) || price <= 0) {
        showInlineError('productPrice', 'Must be a positive number');
        hasErrors = true;
    }
    if (!document.getElementById('productQuantity').value) {
        showInlineError('productQuantity', 'Quantity is required');
        hasErrors = true;
    } else if (isNaN(quantity) || quantity < 0) {
        showInlineError('productQuantity', 'Must be a positive number');
        hasErrors = true;
    }

    if (hasErrors) return;

    showConfirmModal('Add Product', 'Are you sure you want to add this product?', addProduct);
}

async function addProduct() {
    const barcode = document.getElementById('productBarcode').value.trim();
    const name = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value;
    const subCategory = document.getElementById('productSubCategory').value;
    const price = parseFloat(document.getElementById('productPrice').value);
    const quantity = parseInt(document.getElementById('productQuantity').value);
    const expiryDate = document.getElementById('productExpiryDate').value;

    const uniqueKey = name.toLowerCase() + '_' + (expiryDate || 'noexpiry');

    const { data: newProduct, error } = await supabase
        .from('products')
        .insert({
            barcode: barcode,
            name: name,
            category: category + ' / ' + subCategory,
            price: price,
            quantity: quantity,
            expiry_date: expiryDate || null,
            unique_key: uniqueKey
        })
        .select()
        .single();

    if (error) {
        showSuccessModal('Error adding product: ' + error.message);
        return;
    }

    await supabase.from('new_products').insert({
        product_name: name,
        category: category + ' / ' + subCategory,
        quantity: quantity,
        price: price,
        expiry_date: expiryDate || null,
        added_by: currentUser.fullname,
        added_by_role: currentUser.role,
        action_type: 'new'
    });

    await loadData();
    renderProductsTable();
    renderInventoryTable();
    renderSalesAddedTable();
    updateRevenue();

    document.getElementById('productBarcode').value = '';
    document.getElementById('productName').value = '';
    document.getElementById('productCategory').value = '';
    document.getElementById('productSubCategory').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('productQuantity').value = '';
    document.getElementById('productExpiryDate').value = '';

    showSuccessModal('Product added successfully!');
}

function confirmAddQuantity() {
    clearInlineError('quantityProductName');
    clearInlineError('quantityToAdd');
    let hasErrors = false;

    const productName = document.getElementById('quantityProductName').value.trim();
    const quantityToAdd = parseInt(document.getElementById('quantityToAdd').value);
    const hasQtyError = document.getElementById('quantityToAddError').style.display === 'block';

    if (hasQtyError) {
        return;
    }

    if (!productName) {
        showInlineError('quantityProductName', 'Product name is required');
        hasErrors = true;
    }

    if (!document.getElementById('quantityToAdd').value) {
        showInlineError('quantityToAdd', 'Quantity is required');
        hasErrors = true;
    } else if (isNaN(quantityToAdd) || quantityToAdd <= 0) {
        showInlineError('quantityToAdd', 'Must be greater than 0');
        hasErrors = true;
    }

    if (hasErrors) return;

    showConfirmModal('Add Quantity', 'Are you sure you want to add quantity to this product?', addQuantityToProduct);
}

async function addQuantityToProduct() {
    const productName = document.getElementById('quantityProductName').value.trim();
    const quantityToAdd = parseInt(document.getElementById('quantityToAdd').value);
    const expiryDate = document.getElementById('quantityExpiryDate').value;

    const uniqueKey = productName.toLowerCase() + '_' + (expiryDate || 'noexpiry');
    let product = products.find(p => p.unique_key === uniqueKey);

    if (!product) {
        if (expiryDate) {
            const existingProduct = products.find(p => p.name.toLowerCase() === productName.toLowerCase());
            if (existingProduct) {
                const { data: newProduct, error } = await supabase
                    .from('products')
                    .insert({
                        barcode: existingProduct.barcode,
                        name: existingProduct.name,
                        category: existingProduct.category,
                        price: existingProduct.price,
                        quantity: quantityToAdd,
                        expiry_date: expiryDate,
                        unique_key: uniqueKey
                    })
                    .select()
                    .single();

                if (error) {
                    showSuccessModal('Error adding product: ' + error.message);
                    return;
                }

                await supabase.from('new_products').insert({
                    product_name: existingProduct.name,
                    category: existingProduct.category,
                    quantity: quantityToAdd,
                    price: existingProduct.price,
                    expiry_date: expiryDate,
                    added_by: currentUser.fullname,
                    added_by_role: currentUser.role,
                    action_type: 'quantity'
                });
            } else {
                showInlineError('quantityProductName', 'Product not found');
                return;
            }
        } else {
            const existingProduct = products.find(p => p.name.toLowerCase() === productName.toLowerCase());
            if (!existingProduct) {
                showInlineError('quantityProductName', 'Product not found');
                return;
            }

            const newQty = existingProduct.quantity + quantityToAdd;
            const { error } = await supabase
                .from('products')
                .update({ quantity: newQty })
                .eq('product_id', existingProduct.product_id);

            if (error) {
                showSuccessModal('Error updating quantity: ' + error.message);
                return;
            }

            await supabase.from('new_products').insert({
                product_name: existingProduct.name,
                category: existingProduct.category,
                quantity: quantityToAdd,
                price: existingProduct.price,
                expiry_date: expiryDate || null,
                added_by: currentUser.fullname,
                added_by_role: currentUser.role,
                action_type: 'quantity'
            });
        }
    } else {
        const newQty = product.quantity + quantityToAdd;
        const { error } = await supabase
            .from('products')
            .update({ quantity: newQty, expiry_date: expiryDate || null })
            .eq('product_id', product.product_id);

        if (error) {
            showSuccessModal('Error updating quantity: ' + error.message);
            return;
        }

        await supabase.from('new_products').insert({
            product_name: product.name,
            category: product.category,
            quantity: quantityToAdd,
            price: product.price,
            expiry_date: expiryDate || null,
            added_by: currentUser.fullname,
            added_by_role: currentUser.role,
            action_type: 'quantity'
        });
    }

    await loadData();
    renderProductsTable();
    renderInventoryTable();
    renderSalesAddedTable();

    document.getElementById('quantityProductName').value = '';
    document.getElementById('quantityToAdd').value = '';
    document.getElementById('quantityExpiryDate').value = '';

    showSuccessModal('Added ' + quantityToAdd + ' quantity successfully!');
}

function renderProductsTable() {
    const tbody = document.getElementById('productsTableBody');
    const tfoot = document.getElementById('productsTableFoot');
    const searchTerm = document.getElementById('manageProductSearch')?.value.toLowerCase() || '';
    const sortOption = document.getElementById('manageProductSort')?.value || '';
    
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
        return p.name.toLowerCase().includes(searchTerm) || 
            (p.barcode && p.barcode.toLowerCase().includes(searchTerm));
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
            <td class="action-btns">
                <button class="edit-btn" onclick="updateProduct(${p.product_id})">Update</button>
                <button class="delete-btn" onclick="deleteProduct(${p.product_id})">Archive</button>
            </td>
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

function updateProduct(id) {
    const product = products.find(p => p.product_id === id);
    if (product) {
        document.getElementById('updateProductId').value = id;
        document.getElementById('updateProductBarcode').textContent = product.barcode || 'N/A';
        document.getElementById('updateProductName').value = product.name;
        document.getElementById('updateCurrentPrice').textContent = '₱' + parseFloat(product.price).toFixed(2);
        document.getElementById('updateCurrentQuantity').textContent = product.quantity;
        document.getElementById('updateNewPrice').value = product.price;
        document.getElementById('updateQuantityMinus').value = 0;
        
        const catSplit = product.category.split(' / ');
        const mainCat = catSplit[0].toLowerCase();
        const subCat = catSplit[1] || '';
        
        document.getElementById('updateProductCategory').value = mainCat;
        updateUpdateSubcategories();
        document.getElementById('updateProductSubCategory').value = subCat;
        
        document.getElementById('updateModal').classList.add('show');
    }
}

function updateUpdateSubcategories() {
    const category = document.getElementById('updateProductCategory').value;
    const subCatSelect = document.getElementById('updateProductSubCategory');
    const subcats = {
        'food': ['Canned Food', 'Snacks', 'Candy', 'Noodles', 'Bread'],
        'beverages': ['Juice', 'Soft Drinks', 'Energy Drinks', 'Water', 'Powdered Beverages'],
        'school supplies': ['Writing Materials', 'Paper Products', 'Filing & Organization', 'Math & Geometry', 'Cutting & Adhesives', 'School Essentials'],
        'household': ['Cleaning Supplies', 'Cleaning Tools', 'Waste Management', 'Laundry', 'Kitchen Household Items', 'Home Essentials']
    };
    
    subCatSelect.innerHTML = '<option value="">Select Sub-Category</option>';
    if (subcats[category]) {
        subcats[category].forEach(sub => {
            subCatSelect.innerHTML += `<option value="${sub}">${sub}</option>`;
        });
    }
}

function closeUpdateModal() {
    document.getElementById('updateModal').classList.remove('show');
}

function confirmSaveUpdate() {
    clearAllUpdateErrors();
    let hasErrors = false;
    
    const id = parseInt(document.getElementById('updateProductId').value);
    const product = products.find(p => p.product_id === id);
    
    if (!product) return;
    
    const newName = document.getElementById('updateProductName').value.trim();
    const newCategory = document.getElementById('updateProductCategory').value;
    const newSubCategory = document.getElementById('updateProductSubCategory').value;
    const newPrice = parseFloat(document.getElementById('updateNewPrice').value);
    const minusQty = parseInt(document.getElementById('updateQuantityMinus').value);
    
    const catSplit = product.category.split(' / ');
    const oldName = product.name;
    const oldCategory = catSplit[0] ? catSplit[0].toLowerCase() : '';
    const oldSubCategory = catSplit[1] || '';
    const oldPrice = parseFloat(product.price);
    
    if (!newName) {
        showInlineError('updateProductName', 'Product name is required');
        hasErrors = true;
    }
    if (!newCategory) {
        showInlineError('updateProductCategory', 'Please select a category');
        hasErrors = true;
    }
    if (!newSubCategory) {
        showInlineError('updateProductSubCategory', 'Please select a sub-category');
        hasErrors = true;
    }
    if (isNaN(newPrice) || newPrice < 0) {
        showSuccessModal('Price cannot be negative!');
        return;
    }
    if (isNaN(minusQty) || minusQty < 0) {
        showSuccessModal('Quantity to minus cannot be negative!');
        return;
    }
    if (minusQty > product.quantity) {
        showSuccessModal('Cannot minus more than current quantity!');
        return;
    }
    
    if (hasErrors) return;
    
    const newCategoryFull = newCategory + ' / ' + newSubCategory;
    const oldCategoryFull = oldCategory + ' / ' + oldSubCategory;
    const hasChanges = newName !== oldName || newCategoryFull !== oldCategoryFull || newPrice !== oldPrice || minusQty > 0;
    
    if (!hasChanges) {
        return;
    }
    
    showConfirmModal('Update Product', 'Are you sure you want to update this product?', function() {
        saveUpdate();
    });
}

async function saveUpdate() {
    const id = parseInt(document.getElementById('updateProductId').value);
    const product = products.find(p => p.product_id === id);
    
    if (product) {
        const oldPrice = parseFloat(product.price);
        const oldQuantity = product.quantity;
        const newName = document.getElementById('updateProductName').value.trim();
        const newCategory = document.getElementById('updateProductCategory').value;
        const newSubCategory = document.getElementById('updateProductSubCategory').value;
        const newPrice = parseFloat(document.getElementById('updateNewPrice').value);
        const minusQty = parseInt(document.getElementById('updateQuantityMinus').value);
        
        const newQuantity = oldQuantity - minusQty;
        const newCategoryFull = newCategory + ' / ' + newSubCategory;
        const barcode = product.barcode;
        
        let error;
        if (barcode) {
            const { error: updateError } = await supabase
                .from('products')
                .update({ 
                    name: newName,
                    category: newCategoryFull,
                    price: newPrice
                })
                .eq('barcode', barcode);
            error = updateError;
            
            if (!error) {
                const { error: qtyError } = await supabase
                    .from('products')
                    .update({ quantity: newQuantity })
                    .eq('product_id', id);
                error = qtyError;
            }
        } else {
            const { error: updateError } = await supabase
                .from('products')
                .update({ 
                    name: newName,
                    category: newCategoryFull,
                    price: newPrice,
                    quantity: newQuantity
                })
                .eq('product_id', id);
            error = updateError;
        }

        if (error) {
            showSuccessModal('Error updating product: ' + error.message);
            closeUpdateModal();
            return;
        }

        await supabase.from('sales_edited').insert({
            product_name: newName,
            category: newCategoryFull,
            old_price: oldPrice,
            new_price: newPrice,
            old_quantity: oldQuantity,
            new_quantity: newQuantity,
            quantity_change: -minusQty,
            edited_by: currentUser.fullname,
            edited_by_role: currentUser.role
        });

        await loadData();
        renderProductsTable();
        renderInventoryTable();
        closeUpdateModal();
        showSuccessModal('Product updated successfully!');
    }
}

function clearAllUpdateErrors() {
    ['updateProductBarcode', 'updateProductName', 'updateProductCategory', 'updateProductSubCategory'].forEach(clearInlineError);
}

async function deleteProduct(id) {
    showConfirmModal('Archive Product', 'Are you sure you want to archive this product? It will be hidden but can be restored later.', async function() {
        const { error } = await supabase
            .from('products')
            .update({ archived: true })
            .eq('product_id', id);

        if (error) {
            showSuccessModal('Error archiving product: ' + error.message);
            return;
        }

        await loadData();
        renderProductsTable();
        renderInventoryTable();
        showSuccessModal('Product archived successfully!');
    });
}

function filterProducts() {
    renderProductsTable();
}

function filterInventoryBySubCategory(subCategory) {
    currentInventorySubCategory = subCategory;
    
    document.querySelectorAll('.subcategory-filter-btn').forEach(btn => btn.classList.remove('active'));
    const btn = document.querySelector(`.subcategory-filter-btn[onclick*="${subCategory.replace(/'/g, "\\'")}"]`);
    if (btn) btn.classList.add('active');
    
    renderInventoryTable();
}

function filterInventoryByCategory(category) {
    currentInventoryCategory = category;
    currentInventorySubCategory = null;
    renderSubcategoryTabs(category);
    renderInventoryTable();
}

function renderSubcategoryTabs(category) {
    const container = document.getElementById('subcategoryFilterTabs');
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
        const onclick = isAll ? `filterInventoryByCategory('${category}')` : `filterInventoryBySubCategory('${sub}')`;
        const activeClass = isAll ? 'active' : '';
        return `<button class="subcategory-filter-btn ${activeClass}" onclick="${onclick}">${sub}</button>`;
    }).join('');
}

function renderInventoryTable() {
    const tbody = document.getElementById('inventoryTableBody');
    const tfoot = document.getElementById('inventoryTableFoot');
    const searchTerm = document.getElementById('inventorySearch')?.value.toLowerCase() || '';
    const sortOption = document.getElementById('inventorySort')?.value || '';
    const statusFilter = document.getElementById('inventoryStatusFilter')?.value || '';
    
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
        let matchesCategory = currentInventoryCategory === 'all' || catLower.startsWith(currentInventoryCategory.toLowerCase());
        let matchesSubCategory = !currentInventorySubCategory || catLower.includes(currentInventorySubCategory.toLowerCase());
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
            <td colspan="2" style="text-align: right;"><strong>Total:</strong></td>
            <td><strong>₱${totalPrice.toFixed(2)}</strong></td>
            <td><strong>${totalQuantity}</strong></td>
            <td></td>
            <td></td>
        </tr>
    `;
}

function filterInventorySearch() {
    renderInventoryTable();
}

function renderArchiveTable() {
    const tbody = document.getElementById('archiveTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = archivedProducts.map(p => `
        <tr>
            <td>${p.barcode || '-'}</td>
            <td>${p.name}</td>
            <td>${p.category}</td>
            <td>₱${parseFloat(p.price).toFixed(2)}</td>
            <td>${p.quantity}</td>
            <td>${p.expiry_date || '-'}</td>
            <td>
                <button class="btn-restore" onclick="restoreProduct(${p.product_id})">Restore</button>
            </td>
        </tr>
    `).join('');
    
    renderArchivedEmployeesTable();
}

function renderArchivedEmployeesTable() {
    const tbody = document.getElementById('archiveEmployeesTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = archivedEmployees.map(e => `
        <tr>
            <td>${e.username}</td>
            <td>${e.fullname || e.fullName || '-'}</td>
            <td>${e.mobile || '-'}</td>
            <td>${e.email || '-'}</td>
            <td>${e.active ? 'Active' : 'Inactive'}</td>
            <td>
                <button class="btn-restore" onclick="restoreEmployee(${e.employee_id})">Restore</button>
            </td>
        </tr>
    `).join('');
}

async function restoreProduct(id) {
    showConfirmModal('Restore Product', 'Are you sure you want to restore this product?', async function() {
        const { error } = await supabase
            .from('products')
            .update({ archived: false })
            .eq('product_id', id);
        
        if (error) {
            showSuccessModal('Error restoring product: ' + error.message);
            return;
        }
        
        await loadData();
        renderArchiveTable();
        renderProductsTable();
        showSuccessModal('Product restored successfully!');
    });
}

async function restoreEmployee(id) {
    showConfirmModal('Restore Employee', 'Are you sure you want to restore this employee?', async function() {
        const { error } = await supabase
            .from('employee_users')
            .update({ archived: false })
            .eq('employee_id', id);
        
        if (error) {
            showSuccessModal('Error restoring employee: ' + error.message);
            return;
        }
        
        await loadData();
        renderArchivedEmployeesTable();
        renderEmployeesList();
        showSuccessModal('Employee restored successfully!');
    });
}

function updateRevenue() {
    const today = new Date();
    const todayStr = today.toDateString();

    const todaySales = salesSold.filter(s => new Date(s.date).toDateString() === todayStr);
    const todayTotal = todaySales.reduce((sum, s) => sum + (s.price * s.quantity), 0);

    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekSales = salesSold.filter(s => new Date(s.date) >= weekAgo);
    const weekTotal = weekSales.reduce((sum, s) => sum + parseFloat(s.total || (s.price * s.quantity)), 0);

    const monthAgo = new Date(today);
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    const monthSales = salesSold.filter(s => new Date(s.date) >= monthAgo);
    const monthTotal = monthSales.reduce((sum, s) => sum + parseFloat(s.total || (s.price * s.quantity)), 0);

    const yearAgo = new Date(today);
    yearAgo.setFullYear(yearAgo.getFullYear() - 1);
    const yearSales = salesSold.filter(s => new Date(s.date) >= yearAgo);
    const yearTotal = yearSales.reduce((sum, s) => sum + parseFloat(s.total || (s.price * s.quantity)), 0);

    const allTotal = salesSold.reduce((sum, s) => sum + parseFloat(s.total || (s.price * s.quantity)), 0);

    document.getElementById('revenueToday').textContent = '₱' + todayTotal.toFixed(2);
    document.getElementById('revenueWeek').textContent = '₱' + weekTotal.toFixed(2);
    document.getElementById('revenueMonth').textContent = '₱' + monthTotal.toFixed(2);
    document.getElementById('revenueYear').textContent = '₱' + yearTotal.toFixed(2);
    document.getElementById('revenueAll').textContent = '₱' + allTotal.toFixed(2);

    updateRevenueChart(todayTotal, weekTotal, monthTotal, yearTotal, allTotal);
}

let dashboardRevenueChart = null;

function updateDashboardRevenueChart() {
    const ctx = document.getElementById('dashboardRevenueChart').getContext('2d');
    const today = new Date();
    const todayStr = today.toDateString();
    
    const todaySales = salesSold.filter(s => new Date(s.date).toDateString() === todayStr);
    
    const hourlyData = Array(24).fill(0);
    todaySales.forEach(s => {
        const hour = new Date(s.date).getHours();
        hourlyData[hour] += parseFloat(s.total || (s.price * s.quantity));
    });
    
    const hourLabels = Array.from({length: 24}, (_, i) => i + ':00');
    
    if (dashboardRevenueChart) {
        dashboardRevenueChart.destroy();
    }
    
    dashboardRevenueChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: hourLabels,
            datasets: [{
                label: 'Revenue (₱)',
                data: hourlyData,
                fill: true,
                backgroundColor: 'rgba(102, 126, 234, 0.2)',
                borderColor: 'rgba(102, 126, 234, 1)',
                borderWidth: 2,
                tension: 0.4,
                pointRadius: 4,
                pointBackgroundColor: 'rgba(102, 126, 234, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '₱' + value.toFixed(0);
                        }
                    }
                }
            }
        }
    });
}

function updateRevenueChart(today, week, month, year, all) {
    const ctx = document.getElementById('revenueChart').getContext('2d');
    
    if (revenueChart) {
        revenueChart.destroy();
    }

    revenueChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Today', 'This Week', 'This Month', 'This Year', 'All Time'],
            datasets: [{
                label: 'Revenue (₱)',
                data: [today, week, month, year, all],
                backgroundColor: [
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(118, 75, 162, 0.8)',
                    'rgba(102, 126, 234, 0.6)',
                    'rgba(118, 75, 162, 0.6)',
                    'rgba(102, 126, 234, 0.4)'
                ],
                borderColor: [
                    'rgba(102, 126, 234, 1)',
                    'rgba(118, 75, 162, 1)',
                    'rgba(102, 126, 234, 1)',
                    'rgba(118, 75, 162, 1)',
                    'rgba(102, 126, 234, 1)'
                ],
                borderWidth: 1,
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '₱' + value.toFixed(2);
                        }
                    }
                }
            }
        }
    });
}

document.getElementById('addEmployeeForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const username = document.getElementById('empUsername').value.trim();
    const password = document.getElementById('empPassword').value;
    const fullName = document.getElementById('empFullName').value.trim();
    const mobile = document.getElementById('empMobile').value.trim();
    const email = document.getElementById('empEmail').value.trim();
    
    let hasErrors = false;
    
    if (!username) {
        showInlineError('empUsername', 'Username is required');
        hasErrors = true;
    }
    
    if (!password) {
        showInlineError('empPassword', 'Password is required');
        hasErrors = true;
    } else if (!validatePassword(password)) {
        showInlineError('empPassword', 'Password must have at least 3 letters and 3 numbers');
        hasErrors = true;
    }
    
    if (!fullName) {
        showInlineError('empFullName', 'Full Name is required');
        hasErrors = true;
    }
    
    if (!mobile) {
        showInlineError('empMobile', 'Mobile number is required');
        hasErrors = true;
    } else if (!validateMobile(mobile)) {
        showInlineError('empMobile', 'Mobile number must start with 09 and have exactly 11 digits');
        hasErrors = true;
    }
    
    if (!email) {
        showInlineError('empEmail', 'Email is required');
        hasErrors = true;
    } else if (!validateEmail(email)) {
        showInlineError('empEmail', 'Email must contain @ symbol');
        hasErrors = true;
    }
    
    if (hasErrors) return;

    showConfirmModal('Add Employee', 'Are you sure you want to add this employee?', async function() {
        const { error } = await supabase
            .from('employee_users')
            .insert({
                username,
                password,
                fullname: fullName,
                mobile,
                email,
                active: true
            });

        if (error) {
            showSuccessModal('Error adding employee: ' + error.message);
            return;
        }

        await loadData();
        renderEmployeesList();

        document.getElementById('empUsername').value = '';
        document.getElementById('empPassword').value = '';
        document.getElementById('empFullName').value = '';
        document.getElementById('empMobile').value = '';
        document.getElementById('empEmail').value = '';

        showSuccessModal('Employee added successfully!');
    });
});

function renderEmployeesList() {
    const list = document.getElementById('employeeList');
    list.innerHTML = employees.map(e => `
        <div class="employee-card">
            <div class="employee-avatar">${(e.fullname || e.fullName || '').charAt(0)}</div>
            <div class="employee-info">
                <h4>${e.fullname || e.fullName}</h4>
                <p>@${e.username}</p>
                <p>📱 ${e.mobile || 'N/A'}</p>
                <p>✉️ ${e.email || 'N/A'}</p>
                <p>${e.active ? '<span style="color: green;">● Active</span>' : '<span style="color: red;">● Inactive</span>'}</p>
            </div>
            <button class="btn-archive" onclick="archiveEmployee(${e.employee_id})">Archive</button>
        </div>
    `).join('');
}

async function archiveEmployee(id) {
    showConfirmModal('Archive Employee', 'Are you sure you want to archive this employee? They can be restored later.', async function() {
        const { error } = await supabase
            .from('employee_users')
            .update({ archived: true })
            .eq('employee_id', id);

        if (error) {
            showSuccessModal('Error archiving employee: ' + error.message);
            return;
        }

        await loadData();
        renderEmployeesList();
        showSuccessModal('Employee archived successfully!');
    });
}

function renderSalesAddedTable() {
    const tbody = document.getElementById('salesAddedTableBody');
    if (salesAdded.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #666;">No products have been added yet.</td></tr>';
        return;
    }
    tbody.innerHTML = salesAdded.map(s => `
        <tr>
            <td>${new Date(s.date).toLocaleString()}</td>
            <td>${s.product_name}</td>
            <td>${s.category}</td>
            <td>${s.quantity}</td>
            <td>₱${parseFloat(s.price).toFixed(2)}</td>
            <td>${s.added_by_role === 'admin' ? 'Admin' : 'Employee'}: ${s.added_by}</td>
        </tr>
    `).join('');
}

function renderSalesSoldTable() {
    const tbody = document.getElementById('salesSoldTableBody');
    if (salesSold.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #666;">No products have been sold yet.</td></tr>';
        return;
    }
    tbody.innerHTML = salesSold.map(s => `
        <tr>
            <td>${new Date(s.date).toLocaleString()}</td>
            <td>${s.product_name}</td>
            <td>${s.category}</td>
            <td>${s.quantity}</td>
            <td>₱${parseFloat(s.price).toFixed(2)}</td>
            <td>₱${parseFloat(s.total).toFixed(2)}</td>
            <td>Sold By: ${s.sold_by}</td>
        </tr>
    `).join('');
}

function renderSalesEditedTable() {
    const tbody = document.getElementById('salesEditedTableBody');
    if (salesEdited.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #666;">No products have been edited yet.</td></tr>';
        return;
    }
    tbody.innerHTML = salesEdited.map(s => {
        const quantityChange = s.quantity_change;
        const changeDisplay = quantityChange >= 0 ? `+${quantityChange}` : `${quantityChange}`;
        const changeColor = quantityChange >= 0 ? 'color: green;' : 'color: red;';
        return `
        <tr>
            <td>${new Date(s.date).toLocaleString()}</td>
            <td>${s.product_name}</td>
            <td>${s.category}</td>
            <td>₱${parseFloat(s.old_price).toFixed(2)}</td>
            <td>₱${parseFloat(s.new_price).toFixed(2)}</td>
            <td style="${changeColor}">${changeDisplay}</td>
            <td>${s.new_quantity}</td>
            <td>${s.edited_by_role === 'admin' ? 'Admin' : 'Employee'}: ${s.edited_by}</td>
        </tr>
    `}).join('');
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
        renderExpiredTable();
        
        const expiredCount = expiredProducts.filter(ep => ep.status === 'Handling Product').length;
        if (expiredCount > 0) {
            document.getElementById('expiredPopupMessage').textContent = 
                `There are ${expiredCount} product(s) expires within 7 days!`;
            document.getElementById('expiredPopupModal').classList.add('show');
        }
    }
}

function renderExpiredTable() {
    const tbody = document.getElementById('expiredTableBody');
    const searchTerm = document.getElementById('expiredSearch')?.value.toLowerCase() || '';
    const sortOption = document.getElementById('expiredSort')?.value || '';
    const statusFilter = document.getElementById('expiredStatusFilter')?.value || 'all';
    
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
            // Default: handling products first, then by expiry date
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
        renderExpiredTable();
        showSuccessModal('Product marked as handled!');
    });
}

function closeExpiredPopupModal() {
    document.getElementById('expiredPopupModal').classList.remove('show');
}

function showExpiredProductsPage() {
    closeExpiredPopupModal();
    showPage('admin-expired', document.querySelector('[data-page="admin-expired"] .menu-link'));
    renderExpiredTable();
}

let lowStockChart = null;

function renderLowStockChart() {
    const ctx = document.getElementById('lowStockBarChart').getContext('2d');
    const lowStockProducts = products.filter(p => p.quantity <= 10 && p.quantity > 0);
    const outOfStockProducts = products.filter(p => p.quantity === 0);
    
    if (lowStockChart) {
        lowStockChart.destroy();
    }
    
    lowStockChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Low Stock', 'Out of Stock'],
            datasets: [{
                data: [lowStockProducts.length, outOfStockProducts.length],
                backgroundColor: [
                    'rgba(255, 193, 7, 0.8)',
                    'rgba(220, 53, 69, 0.8)'
                ],
                borderColor: [
                    'rgba(255, 193, 7, 1)',
                    'rgba(220, 53, 69, 1)'
                ],
                borderWidth: 1,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

function renderLowStockTable() {
    const tbody = document.getElementById('lowStockTableBody');
    const lowStockProducts = products.filter(p => p.quantity <= 10);
    
    if (lowStockProducts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #666;">No low stock products.</td></tr>';
        return;
    }
    
    tbody.innerHTML = lowStockProducts.map(p => {
        let status, statusColor;
        if (p.quantity === 0) {
            status = 'Out of Stock';
            statusColor = 'color: red;';
        } else if (p.quantity <= 5) {
            status = 'Low on Stock';
            statusColor = 'color: #dc3545; font-weight: bold;';
        } else {
            status = 'Low Stock';
            statusColor = 'color: orange;';
        }
        return `
            <tr>
                <td>${p.name}</td>
                <td>${p.category || '-'}</td>
                <td>${p.quantity}</td>
                <td><span style="${statusColor}">${status}</span></td>
            </tr>
        `;
    }).join('');
}

function updateAdminDashboard() {
    renderLowStockChart();
    renderLowStockTable();
}

function validatePassword(password) {
    const letters = (password.match(/[a-zA-Z]/g) || []).length;
    const numbers = (password.match(/[0-9]/g) || []).length;
    return letters >= 3 && numbers >= 3;
}

function validateMobile(mobile) {
    return /^09\d{9}$/.test(mobile);
}

function validateEmail(email) {
    return email.includes('@');
}

function printReport(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('print-active'));
    const page = document.getElementById(pageId);
    if (page) page.classList.add('print-active');
    document.body.classList.add('print-mode');
    window.print();
}

function afterPrint() {
    document.body.classList.remove('print-mode');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('print-active'));
}

if (window.matchMedia) {
    window.matchMedia('print').addEventListener('change', function(mql) {
        if (!mql.matches) afterPrint();
    });
}
window.addEventListener('afterprint', afterPrint);

init();