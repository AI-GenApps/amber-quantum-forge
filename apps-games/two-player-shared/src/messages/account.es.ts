import type { Translation } from "../i18n";
import type { accountText } from "./account";

export default {
  label: "Cuenta de jugador",
  yourProfile: "Tu perfil",
  devices: "Juega en tus dispositivos",
  signedIn: "Sesión iniciada: {name}",
  synced: "Tu perfil, favoritos y las últimas 12 partidas se sincronizan entre dispositivos.",
  recent: "Jugados hace poco",
  refresh: "Actualizar",
  signOut: "Cerrar sesión",
  deleteWarning:
    "¿Eliminar tu perfil sincronizado, favoritos y juegos recientes en todos los dispositivos? No se puede deshacer. Verifica con tu clave de acceso para continuar. Borra aparte la clave guardada en tu gestor de contraseñas.",
  verifyDelete: "Verificar y eliminar",
  cancel: "Cancelar",
  deleteAccount: "Eliminar cuenta",
  loadFailed: "No se pudo cargar tu cuenta. Juegas sin cuenta en este dispositivo.",
  retry: "Reintentar",
  create:
    "Crea una clave de acceso para copiar tu perfil y favoritos y sincronizar tus últimas 12 partidas. Usa la misma clave en otro dispositivo para entrar. Los datos sin cuenta quedan en este dispositivo.",
  signIn: "Entrar con clave",
  createPasskey: "Crear clave",
  keep: "Conserva el acceso a tu clave. No hay contraseña ni recuperación por correo.",
  privacy: "Privacidad",
  unsupported: "Este navegador no admite claves de acceso. Puedes seguir jugando sin cuenta.",
  wait: "Espera un momento…",
  errors: {
    cancelled: "Cancelado. Tu perfil no cambió.",
    wait: "Espera un minuto y vuelve a intentarlo.",
    cookies: "Permite las cookies y entra con tu nueva clave de acceso.",
    signOut: "No se pudo cerrar sesión. Reconéctate y reintenta.",
    verify: "No se pudo verificar tu clave. Revisa la conexión y reintenta.",
    changed: "Tu perfil cambió en otro lugar. Actualiza antes de editar.",
    sync: "No se pudo sincronizar. Revisa la conexión y reintenta.",
  },
} satisfies Translation<typeof accountText>;
