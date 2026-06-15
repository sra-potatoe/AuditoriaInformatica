# 🍿 Palomitas SRL - Backend API

API REST con Node.js + Express + PostgreSQL para el sistema de Palomitas de Maíz SRL.

---

## 📁 Estructura del proyecto

```
backend/
├── sql/
│   └── schema.sql              ← Script para crear la BD
├── src/
│   ├── config/
│   │   └── db.js               ← Conexión a PostgreSQL
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── productos.controller.js
│   │   ├── usuarios.controller.js
│   │   └── contacto.controller.js
│   ├── middlewares/
│   │   └── auth.middleware.js  ← JWT + verificación de roles
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── productos.routes.js
│   │   ├── usuarios.routes.js
│   │   └── contacto.routes.js
│   └── index.js                ← Entrada principal
├── .env.example
└── package.json
```

---

## ⚙️ Instalación paso a paso

### 1. Instalar dependencias
```bash
cd backend
npm install
```

### 2. Configurar variables de entorno
```bash
cp .env.example .env
```
Edita el archivo `.env` con tus datos:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=palomitas_db
DB_USER=postgres
DB_PASSWORD=TU_PASSWORD
JWT_SECRET=cualquier_frase_secreta_larga
```

### 3. Crear la base de datos en PostgreSQL
```bash
psql -U postgres -c "CREATE DATABASE palomitas_db;"
psql -U postgres -d palomitas_db -f sql/schema.sql
```

### 4. Iniciar el servidor
```bash
# Desarrollo (reinicia automáticamente)
npm run dev

# Producción
npm start
```

El servidor corre en: **http://localhost:5000**

---

## 🔐 Roles del sistema

| Rol       | Descripción                                 |
|-----------|---------------------------------------------|
| admin     | Acceso total: usuarios, productos, mensajes |
| empleado  | Crear/editar productos, ver mensajes        |
| cliente   | Solo lectura de productos públicos          |

**Usuario admin por defecto:**
- Username: `admin`
- Password: `password`

> ⚠️ Cambia la contraseña del admin después de la primera instalación.

---

## 📡 Endpoints de la API

### Auth  `/api/auth`
| Método | Ruta         | Acceso       | Descripción              |
|--------|--------------|--------------|--------------------------|
| POST   | /login       | Público      | Iniciar sesión           |
| POST   | /register    | Solo admin   | Registrar nuevo usuario  |
| GET    | /perfil      | Autenticado  | Ver perfil propio        |

### Productos  `/api/productos`
| Método | Ruta         | Acceso             | Descripción              |
|--------|--------------|--------------------|--------------------------|
| GET    | /            | Público            | Listar todos             |
| GET    | /:id         | Público            | Obtener uno              |
| POST   | /            | Admin / Empleado   | Crear producto           |
| PUT    | /:id         | Admin / Empleado   | Actualizar producto      |
| DELETE | /:id         | Solo admin         | Eliminar producto        |

### Usuarios  `/api/usuarios`
| Método | Ruta         | Acceso       | Descripción              |
|--------|--------------|--------------|--------------------------|
| GET    | /            | Solo admin   | Listar usuarios          |
| GET    | /roles       | Solo admin   | Listar roles             |
| GET    | /:id         | Solo admin   | Ver usuario              |
| PUT    | /:id         | Solo admin   | Actualizar usuario       |
| DELETE | /:id         | Solo admin   | Eliminar usuario         |

### Contacto  `/api/contacto`
| Método | Ruta         | Acceso             | Descripción              |
|--------|--------------|--------------------|--------------------------|
| POST   | /            | Público            | Enviar mensaje           |
| GET    | /            | Admin / Empleado   | Ver todos los mensajes   |
| PATCH  | /:id/leer    | Admin / Empleado   | Marcar como leído        |

---

## 🔗 Cómo conectar el frontend React

### 1. Crear archivo `src/api/api.js` en tu frontend:
```js
const BASE_URL = "http://localhost:5000/api";

// Login
export const loginUsuario = async (username, password) => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
    });
    return res.json();
};

// Obtener productos
export const getProductos = async () => {
    const res = await fetch(`${BASE_URL}/productos`);
    return res.json();
};

// Enviar mensaje de contacto
export const enviarMensaje = async (datos) => {
    const res = await fetch(`${BASE_URL}/contacto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
    });
    return res.json();
};

// Petición con token (para rutas protegidas)
export const fetchConToken = async (ruta, metodo = "GET", datos = null) => {
    const token = localStorage.getItem("token");
    const opciones = {
        method: metodo,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
    };
    if (datos) opciones.body = JSON.stringify(datos);
    const res = await fetch(`${BASE_URL}${ruta}`, opciones);
    return res.json();
};
```

### 2. Ejemplo - Login.jsx con backend:
```jsx
import { loginUsuario } from "../api/api";

function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        const data = await loginUsuario(username, password);
        if (data.ok) {
            localStorage.setItem("token", data.token);
            localStorage.setItem("usuario", JSON.stringify(data.usuario));
            // redirigir según rol: data.usuario.rol
        } else {
            alert(data.mensaje);
        }
    };
    // ...
}
```

### 3. Ejemplo - Productos.jsx con backend:
```jsx
import { getProductos } from "../api/api";
import { useEffect, useState } from "react";

function Productos() {
    const [productos, setProductos] = useState([]);

    useEffect(() => {
        getProductos().then(data => {
            if (data.ok) setProductos(data.productos);
        });
    }, []);
    // ...
}
```

---

## 🧪 Probar la API (con curl o Postman)

```bash
# Health check
curl http://localhost:5000/api/health

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"password"}'

# Listar productos (público)
curl http://localhost:5000/api/productos

# Enviar mensaje de contacto
curl -X POST http://localhost:5000/api/contacto \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Ana","email":"ana@test.com","asunto":"Consulta","mensaje":"Hola!"}'
```
