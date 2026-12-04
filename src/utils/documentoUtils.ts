export function formatarRg(valor: string): string {
  const digits = String(valor || '').replace(/\D/g, '').slice(0, 9);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}-${digits.slice(8)}`;
}

export function obterRgFormatadoAtleta(
  atleta?: {
    rg?: string;
    documento?: string;
    cpf?: string;
  } | null
): string {
  if (!atleta) return '';
  const rgStr = String(atleta.rg || '').trim();
  if (rgStr) {
    return formatarRg(rgStr);
  }
  const docStr = String(atleta.documento || '').trim();
  const cpfStr = String(atleta.cpf || '').trim();
  if (docStr && docStr !== cpfStr) {
    const docDigits = docStr.replace(/\D/g, '');
    const cpfDigits = cpfStr.replace(/\D/g, '');
    if (docDigits && docDigits !== cpfDigits && docDigits.length <= 9) {
      return formatarRg(docStr);
    }
  }
  return '';
}
