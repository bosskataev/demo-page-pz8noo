// Тестовые номера и коды (prototype.md, раздел 4.2; FR-REG-050). Код 000 в российской нумерации
// никому не выдан, поэтому номера +7 000 000-00-NN не могут оказаться чьими-то (допущение —
// проверяет prototype-reviewer). Коды — четыре цифры (выбор автора).

export const TEST_NUMBERS = Object.freeze([
  // Участник встречи с продавцом: согласие, правила, карту делает сам.
  Object.freeze({ phone: '+7 000 000-00-01', code: '0101', userId: 'participant-seller', admitted: false, trainingCard: false }),
  // Участник встречи с покупателем: отметка сотрудника «допущен» и учебная карта стоят заранее
  // (FR-ADM-043; решение оркестратора О-32; раздел 13, выбор 8). Правила площадки не приняты.
  Object.freeze({ phone: '+7 000 000-00-02', code: '0202', userId: 'participant-buyer', admitted: true, trainingCard: true }),
  // Только для проверки прототипа: отметки «допущен» нет. Единственный номер, у которого экран ведущего
  // показывает «Отметить «допущен»» (prototype.md, 8.3; решение оркестратора по PS-08): у продавца 01 её нет.
  Object.freeze({ phone: '+7 000 000-00-03', code: '0303', userId: 'check-buyer', admitted: false, trainingCard: false, leadAdmits: true })
]);
