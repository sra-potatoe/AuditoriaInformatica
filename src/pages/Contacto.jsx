function Contacto() {
    return (
        <div className="container mt-5">

            <h1>Contacto</h1>

            <form>

                <div className="mb-3">
                    <label>Nombre</label>
                    <input
                        type="text"
                        className="form-control"
                    />
                </div>

                <div className="mb-3">
                    <label>Email</label>
                    <input
                        type="email"
                        className="form-control"
                    />
                </div>

                <div className="mb-3">
                    <label>Mensaje</label>
                    <textarea
                        className="form-control"
                        rows="5"
                    />
                </div>

                <button className="btn btn-primary">
                    Enviar
                </button>

            </form>

        </div>
    )
}

export default Contacto