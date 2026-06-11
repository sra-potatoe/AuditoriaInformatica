function Login() {
    return (
        <div className="container mt-5">

            <div className="row justify-content-center">

                <div className="col-md-4">

                    <div className="card">

                        <div className="card-body">

                            <h2 className="text-center mb-4">
                                Iniciar Sesión
                            </h2>

                            <form>

                                <div className="mb-3">
                                    <label>Usuario</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                    />
                                </div>

                                <div className="mb-3">
                                    <label>Contraseña</label>
                                    <input
                                        type="password"
                                        className="form-control"
                                    />
                                </div>

                                <button className="btn btn-success w-100">
                                    Ingresar
                                </button>

                            </form>

                        </div>

                    </div>

                </div>

            </div>

        </div>
    )
}

export default Login