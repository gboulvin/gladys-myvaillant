# myVAILLANT

Controle calderas y bombas de calor Vaillant con la nube myVAILLANT.

## Instalación

En Gladys, abra **Integraciones** y la tienda de integraciones externas. Busque **myVAILLANT** y pulse **Instalar**. Espere a que arranque el contenedor.

## Configuración

Rellene la pestaña **Configuración**: su **usuario** y **contraseña** de myVAILLANT (la cuenta de la aplicación myVAILLANT), la **marca**, el **país** de la cuenta y el **intervalo de actualización** (mínimo 60 s, 300 s por defecto). Use el botón **Probar la conexión** y luego inicie una búsqueda en Gladys para añadir los dispositivos. No se admite la verificación en dos pasos.

## Dispositivos

Por cada sistema de la cuenta: un dispositivo **sistema** (temperatura exterior, presión del agua), un dispositivo por **zona de calefacción** (temperatura ambiente, actividad de la calefacción, temperatura objetivo ajustable) y un dispositivo de **agua caliente** (temperatura del depósito, temperatura objetivo).

## Escenas y paneles

**Disparadores**: _Calefacción iniciada o detenida_ (por zona, filtro por estado) y _Presión de agua baja_ (por debajo de 1 bar). **Acciones**: _Ajustar una temperatura objetivo_ (zona o agua caliente, resultado: temperatura aplicada) y _Actualizar los datos_. **Widget**: _Resumen de calefacción_ con temperaturas exterior, de agua caliente y de zonas, qué está calentando y un botón para actualizar. En una zona que sigue su programa horario, un nuevo objetivo es una excepción temporal de unas horas.

## Conviene saber

La integración necesita Internet: habla con la nube de Vaillant, que no tiene API pública oficial. Sigue la biblioteca de código abierto myPyllant y puede dejar de funcionar si Vaillant cambia el servicio. Su contraseña se queda en Gladys y nunca se registra.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-myvaillant/issues).
