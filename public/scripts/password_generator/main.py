# lsx7
from random import randint
choiceList = [["1", "2", "3", "4", "5", "6", "7", "8", "9"],
              ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
                  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"],
              ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m",
                  "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"],
            #   ["~", "!", "@", "#", "$", "%", "^", "&", "*",
            #       "(", ")", "_", "+", "-", "=", "`", "{", "}", "|", ":", "\"", "<", ">", "?", "[", "]", "\\", ";", "'", ",", ".", "/"]
              ]
for i in range(20):
    pas = ""
    lasChar = ""
    la2Char = ""
    lasType = -1
    la2Type = -1
    for j in range(30):
        while True:
            newType = randint(0, len(choiceList)-1)
            if lasType != newType and la2Type != newType:
                la2Type, lasType = lasType, newType
                break
        while True:
            addChar = choiceList[newType][randint(
                0, len(choiceList[newType])-1)]
            if lasChar != addChar and la2Char != addChar:
                la2Char, lasChar = lasChar, addChar
                break
        pas += addChar
    print(pas)
input()
